// The icons of the class skills, put together from small stamps, lines, discs and rings
// on a back in the class's own colour. They come out as the same grids of 16 x 16 cells
// that skillIcons.js holds, so nothing that draws one knows the difference.

import { CLASSES } from '../game/content/index.js';

const SIZE = 16;

// `A` and `B` stand for the colours a picture gives; the rest are the palette's own.
const STAMPS = {
  skull: ['.AAAAA.', 'AAAAAAA', 'AkkAkkA', 'AkkAkkA', 'AAAkAAA', '.AAAAA.', '.AkAkA.'],
  heart: ['.AA.AA.', 'ABAAAAA', 'AAAAAAA', '.AAAAA.', '..AAA..', '...A...'],
  eye: ['...AAAAA...', '.AAwwwwwAA.', 'AwwwBBBwwwA', 'AwwwBkBwwwA', 'AwwwBBBwwwA', '.AAwwwwwAA.', '...AAAAA...'],
  hand: ['.A.A.A..', '.A.A.A.A', '.A.A.A.A', '.AAAAAAA', 'AAAAAAAA', 'AAAAAAAA', '.AAAAAA.', '..AAAA..', '..BBBB..'],
  fist: ['.AAAAAA.', 'AkAkAkAA', 'AAAAAAAA', 'AkAkAkAA', 'AAAAAAAA', 'BBBAAAA.', '.AAAAAA.', '..AAAA..'],
  shield: ['AAAAAAAAA', 'ABBBBBBBA', 'ABBBBBBBA', 'ABBBBBBBA', 'ABBBBBBBA', 'ABBBBBBBA', '.ABBBBBA.', '..ABBBA..', '...ABA...', '....A....'],
  flame: ['...A....', '...AA...', '..AAA.A.', '.AAAAAA.', '.AABAAAA', 'AAABBAAA', 'AABBBBAA', 'AABBBBAA', '.AABBAA.', '..AAAA..'],
  drop: ['..A..', '..A..', '.AAA.', '.AAA.', 'ABAAA', 'ABAAA', 'AAAAA', '.AAA.'],
  bolt: ['...AAA', '..AAA.', '.AAA..', 'AAAAAA', '...AA.', '..AA..', '.AA...', '.A....'],
  note: ['..AAAAA', '..AAAAA', '..A...A', '..A...A', '..A...A', 'AAA.AAA', 'AAA.AAA'],
  star: ['..A..', '..A..', 'AAAAA', '..A..', '..A..'],
  coin: ['.AAAA.', 'AABBAA', 'ABAAAA', 'AABBAA', 'AAAABA', 'AABBAA', '.AAAA.'],
  bottle: ['.tt.', '.AA.', '.AA.', 'AAAA', 'ABBBA', 'ABBBBA', 'ABBwBA', 'ABBBBA', '.AAAA.'].map((row, i) => (
    i < 3 ? `.${row}.` : i === 3 ? `.${row}.` : i === 4 ? `${row}.` : row)),
  scroll: ['AAAAAAAAA', 'BAAAAAAAB', '.AkkkkkA.', '.AAAAAAA.', '.AkkkkkA.', '.AAAAAAA.', '.AkkkAAA.', 'BAAAAAAAB', 'AAAAAAAAA'],
  lips: ['..AA.AA..', '.AAAAAAA.', 'AABBBBBAA', '.AAAAAAA.', '..AAAAA..'],
  mouth: ['.AAAAAAA.', 'AwwwwwwwA', 'AkkkkkkkA', 'AkkrrrkkA', 'AAkrrrkAA', '.AAAAAAA.'],
  boot: ['AAAA...', 'AAAA...', 'AAAA...', 'AAAA...', 'AAAAAA.', 'AAAAAAA', 'BBBBBBB'],
  mask: ['A.......A', 'AAAAAAAAA', 'AkkAAAkkA', 'AAkAAAkAA', '.AAAAAAA.', '.AkkkkkA.', '..AAAAA..', '...AAA...'],
  sad: ['.AAAAAA.', 'AAAAAAAA', 'AkAAAAkA', 'AkAAAAkA', 'AAAAAAAA', 'AAkkkkAA', 'AkAAAAkA', '.AAAAAA.'],
  glad: ['.AAAAAA.', 'AAAAAAAA', 'AkAAAAkA', 'AkAAAAkA', 'AAAAAAAA', 'AkAAAAkA', 'AAkkkkAA', '.AAAAAA.'],
  die: ['AAAAAAA', 'AkAAAkA', 'AAAAAAA', 'AAAkAAA', 'AAAAAAA', 'AkAAAkA', 'AAAAAAA'],
  bone: ['.AA......', 'AAA......', 'AAAA.....', '..AAA....', '...AAA...', '....AAAA.', '.....AAA.', '.....AA..'],
  crown: ['A...A...A', 'AA.AAA.AA', 'AAAAAAAAA', 'ABAABAABA', 'AAAAAAAAA'],
  anchor: ['...AAA...', '...A.A...', '...AAA...', '.AAAAAAA.', '....A....', '....A....', 'A...A...A', 'AA..A..AA', '.AAAAAAA.', '...AAA...'],
  person: ['..AA..', '..AA..', '.AAAA.', 'A.AA.A', 'A.AA.A', '..AA..', '.A..A.', '.A..A.', 'AA..AA'],
  runner: ['....AA.', '....AA.', '.AAAA..', 'A.AAAA.', '..AA..A', '.AAAA..', 'AA..A..', '....AA.'],
  brain: ['.AAA.AAA.', 'AABAABAAA', 'ABAAABAAA', 'AAABABAAB', 'AABAAABAA', '.AAAABAA.', '...AAA...'],
  gavel: ['...AAA....', '..AAAAA...', '.AAAAAAA..', '..AAAAAt..', '...AAA.tt.', '....A...tt', '.........t', 'BBBBBB....', 'BBBBBB....'],
  ghost: ['..AAAA..', '.AAAAAA.', 'AAkAAkAA', 'AAkAAkAA', 'AAAAAAAA', 'AAAkkAAA', 'AAAAAAAA', 'AAAAAAAA', 'A.AA.AA.'],
  gear: ['..A..A..', '.AAAAAA.', 'AAABBAAA', '.AB..BA.', '.AB..BA.', 'AAABBAAA', '.AAAAAA.', '..A..A..'],
  bomb: ['.....ty.', '....t..y', '..AAA...', '.AAAAA..', 'ABAAAAA.', 'ABAAAAA.', 'AAAAAAA.', '.AAAAA..', '..AAA...'],
  clock: ['..AAAA..', '.AwwwwA.', 'AwwkwwwA', 'AwwkwwwA', 'AwwkkkwA', 'AwwwwwwA', '.AwwwwA.', '..AAAA..'],
  horn: ['.......A', '.....AAA', '...AAAAA', 'BAAAAAAA', 'BAAAAAAA', '...AAAAA', '.....AAA', '.......A'],
  camera: ['..BBB.....', 'AAAAAAAAAA', 'AAAwwwAAAy', 'AAwcccwAAA', 'AAwcccwAAA', 'AAAwwwAAAA', 'AAAAAAAAAA'],
  key: ['.AAA....', 'A...A...', 'A...AAAA', 'A...A.AA', '.AAA..A.'],
  needle: ['A.......', '.A......', '..AAA...', '..AwwA..', '..AwBBA.', '...ABBA.', '....AA.B', '......B.'],
  mug: ['.w.w....', 'w.w.....', 'AAAAAA..', 'ABBBBAA.', 'AAAAAA.A', 'AAAAAAA.', 'AAAAAA..', '.AAAA...'],
  pie: ['..w.ww..', '.wwwwww.', 'wwwwwwww', 'AAAAAAAA', '.ABABAB.', '..AAAA..'],
  jaw: ['w.w.w.w.w', 'wwwwwwwww', '.kkkkkkk.', '.kkkkkkk.', 'wwwwwwwww', 'w.w.w.w.w'],
  tooth: ['A.....A', 'AA...AA', '.AA.AA.', '.AAAAA.', '..AAA..', '..AAA..', '...A...'],
  stone: ['..AAA..', '.ABBAA.', 'ABAAAAA', 'AAAAABA', 'AAAABBA', '.AAAAA.'],
  cross: ['..AA..', '..AA..', 'AAAAAA', 'AAAAAA', '..AA..', '..AA..'],
  plus: ['.A.', 'AAA', '.A.'],
  up: ['..A..', '.AAA.', 'AAAAA', '..A..', '..A..'],
  dot: ['AA', 'AA'],
  gem: ['.AAAAA.', 'AwAAAAA', '.AwAAA.', '..AwA..', '...A...'],
  tie: ['.AAA.', '..A..', '.AAA.', '.AAA.', 'AAAAA', 'AAAAA', '.AAA.', '..A..'],
  bubble: ['.AAAAAAAAA.', 'AAAAAAAAAAA', 'AAAAAAAAAAA', 'AAAAAAAAAAA', 'AAAAAAAAAAA', '.AAAAAAAAA.', '..AA.......', '.AA........'],
};

/** A grid to draw on. Every shape takes its colour as a character of the palette. */
function canvas() {
  const cells = Array.from({ length: SIZE }, () => Array(SIZE).fill('.'));
  const set = (x, y, color) => {
    const row = cells[Math.round(y)];
    const col = Math.round(x);
    if (row && col >= 0 && col < SIZE) row[col] = color;
  };
  const each = (test, color) => {
    for (let y = 0; y < SIZE; y += 1) for (let x = 0; x < SIZE; x += 1) if (test(x, y)) set(x, y, color);
  };
  const draw = {
    stamp(name, x, y, a, b = 'k') {
      STAMPS[name].forEach((row, dy) => [...row].forEach((char, dx) => {
        if (char !== '.') set(x + dx, y + dy, char === 'A' ? a : char === 'B' ? b : char);
      }));
      return draw;
    },
    line(x1, y1, x2, y2, color, width = 1) {
      const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
      for (let i = 0; i <= steps; i += 1) {
        const x = Math.round(x1 + ((x2 - x1) * i) / steps);
        const y = Math.round(y1 + ((y2 - y1) * i) / steps);
        for (let w = 0; w < width; w += 1) set(Math.min(15, x + w), y, color);
      }
      return draw;
    },
    disc(x, y, radius, color) {
      each((col, row) => Math.hypot(col - x, row - y) <= radius, color);
      return draw;
    },
    ring(x, y, radius, color, width = 1) {
      each((col, row) => Math.abs(Math.hypot(col - x, row - y) - radius) <= width / 2, color);
      return draw;
    },
    box(x, y, w, h, color) {
      each((col, row) => col >= x && col < x + w && row >= y && row < y + h, color);
      return draw;
    },
    /** A blade from its point to its hilt, with a guard. */
    blade(x1, y1, x2, y2, color = 's', edge = 'w') {
      draw.line(x1, y1, x2, y2, edge).line(x1 + 1, y1, x2 + 1, y2, color);
      draw.box(x2 - 1, y2, 4, 1, 'e').box(x2, y2 + 1, 2, 2, 't');
      return draw;
    },
    /** Four arrows, toward the middle or away from it. */
    arrows(color, inward) {
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
        const tip = inward ? 4 : 7;
        for (let i = 0; i < 3; i += 1) {
          const along = inward ? tip + i : tip - i;
          for (let side = -i; side <= i; side += 1) {
            set(7.5 + dx * along + (dx ? (dx > 0 ? 0.5 : -0.5) : side + 0.5), 7.5 + dy * along + (dy ? (dy > 0 ? 0.5 : -0.5) : side + 0.5), color);
          }
        }
      }
      return draw;
    },
    rows: () => cells.map((row) => row.join('')),
  };
  return draw;
}

const at = (count, radius, visit, turn = 0) => {
  for (let i = 0; i < count; i += 1) {
    const angle = turn + (i * Math.PI * 2) / count;
    visit(7.5 + Math.sin(angle) * radius, 7.5 - Math.cos(angle) * radius, i);
  }
};

/** By class: what draws each of its eight pictures. */
const PICTURES = {
  bouncer: {
    halt_mortal: (d) => d.arrows('e', true).stamp('hand', 4, 4, 'w', 'e'),
    ward_of_warding: (d) => d.stamp('shield', 3, 3, 'e', 'b').stamp('plus', 6, 5, 'w'),
    stonewall: (d) => { for (let y = 0; y < 4; y += 1) for (let x = -1; x < 4; x += 1) d.box(x * 5 + (y % 2) * 2, 2 + y * 3, 4, 2, y % 2 ? 's' : 'd'); },
    stand_there: (d) => d.stamp('person', 5, 3, 'e').line(1, 13, 14, 13, 'w').line(2, 3, 2, 11, 's').line(13, 3, 13, 11, 's'),
    brief_petrify: (d) => d.stamp('person', 2, 4, 's').stamp('person', 8, 4, 'd').box(1, 13, 14, 1, 's'),
    indoor_earthquake: (d) => d.box(1, 9, 14, 5, 't').line(7, 3, 5, 7, 'k', 2).line(5, 7, 9, 10, 'k', 2).line(9, 10, 6, 14, 'k', 2).stamp('stone', 1, 2, 's', 'w').stamp('stone', 9, 1, 's', 'w'),
    bulwark: (d) => { at(4, 5.5, (x, y) => d.disc(x, y, 1.8, 's')); d.disc(7.5, 7.5, 2.4, 'e'); },
    banish: (d) => d.stamp('fist', 1, 4, 'e', 't').line(10, 7, 14, 7, 'w').line(10, 4, 14, 2, 'w').line(10, 10, 14, 12, 'w'),
  },
  crossing_guard: {
    barrier_bash: (d) => d.box(9, 1, 3, 14, 'c').box(10, 1, 1, 14, 'w').line(2, 4, 6, 4, 'b').line(1, 8, 6, 8, 'b').line(2, 12, 6, 12, 'b'),
    attention_beacon: (d) => d.box(6, 7, 4, 7, 's').disc(7.5, 4.5, 2.6, 'y').line(1, 1, 3, 3, 'w').line(14, 1, 12, 3, 'w').line(0, 6, 3, 6, 'w').line(12, 6, 15, 6, 'w'),
    personal_field: (d) => d.ring(7.5, 7.5, 6.3, 'c', 1.4).stamp('person', 5, 3, 'w'),
    kinetic_rebuke: (d) => d.line(13, 2, 7, 7, 'r', 2).line(7, 8, 13, 13, 'y', 2).box(3, 2, 2, 12, 'c').line(13, 13, 10, 13, 'y').line(13, 13, 13, 10, 'y'),
    safe_passage: (d) => { d.box(1, 3, 14, 10, 'k'); for (let x = 2; x < 14; x += 4) d.box(x, 3, 2, 10, 'w'); d.stamp('up', 5, 5, 'l'); },
    repulsor_wave: (d) => d.disc(7.5, 7.5, 1.6, 'w').ring(7.5, 7.5, 4, 'c', 1.1).ring(7.5, 7.5, 7, 'b', 1.1),
    firm_redirect: (d) => d.line(1, 13, 7, 7, 'c', 2).line(7, 7, 13, 7, 'w', 2).line(13, 7, 10, 4, 'w', 2).line(13, 7, 10, 10, 'w', 2),
    stasis_field: (d) => d.ring(7.5, 9, 6.2, 'c', 1.2).box(0, 10, 16, 6, '.').line(1, 10, 14, 10, 'w').stamp('clock', 4, 4, 'b'),
  },
  forklift_operator: {
    servo_punch: (d) => d.stamp('fist', 1, 5, 'o', 'd').box(9, 7, 3, 3, 's').stamp('gear', 8, 1, 's', 'k'),
    tractor_beam: (d) => { for (let i = 0; i < 12; i += 1) d.line(7 - i / 3, 2 + i, 8 + i / 3, 2 + i, i % 3 ? 'y' : 'w'); d.stamp('up', 5, 8, 'k').box(4, 1, 8, 2, 's'); },
    proximity_alarm: (d) => d.disc(7.5, 7.5, 2.5, 'r').ring(7.5, 7.5, 4.6, 'o', 1).ring(7.5, 7.5, 6.8, 'y', 1),
    antigrav_lift: (d) => d.stamp('stone', 4, 2, 'o', 'y').stamp('up', 1, 10, 'c').stamp('up', 10, 10, 'c'),
    containment_foam: (d) => d.disc(4, 10, 3, 'w').disc(9, 11, 3.2, 'w').disc(12, 7, 2.4, 'c').disc(7, 6, 2.8, 'w').disc(3, 4, 1.4, 'c'),
    gravity_shove: (d) => { for (let i = 0; i < 3; i += 1) d.line(3 + i * 4, 3, 6 + i * 4, 7, 'y', 2).line(6 + i * 4, 8, 3 + i * 4, 12, 'y', 2); },
    overclock: (d) => d.stamp('gear', 4, 4, 'y', 'r').stamp('bolt', 9, 1, 'w').line(1, 14, 14, 14, 'o'),
    all_the_gravity: (d) => d.arrows('y', true).disc(7.5, 7.5, 3.2, 'k').ring(7.5, 7.5, 3.4, 'o', 1),
  },
  courier: {
    blink_strike: (d) => d.blade(13, 2, 5, 10).line(1, 3, 5, 3, 'l').line(1, 6, 4, 6, 'l'),
    wrong_dimension: (d) => d.stamp('runner', 1, 4, 'g').stamp('runner', 7, 4, 'c'),
    fast_forward: (d) => { for (const x of [1, 8]) for (let i = 0; i < 6; i += 1) d.line(x + i, 2 + i, x + i, 13 - i, 'l'); },
    target_lock: (d) => d.ring(7.5, 7.5, 5.2, 'r', 1.2).line(7, 0, 7, 4, 'w').line(7, 11, 7, 15, 'w').line(0, 7, 4, 7, 'w').line(11, 7, 15, 7, 'w').stamp('dot', 7, 7, 'r'),
    terminal_velocity: (d) => d.stamp('boot', 5, 3, 'c', 'w').line(6, 0, 6, 1, 'l').line(9, 0, 9, 1, 'l').box(2, 12, 12, 1, 'w').line(1, 14, 3, 13, 'o').line(14, 14, 12, 13, 'o'),
    everywhere_at_once: (d) => at(5, 5.5, (x, y) => d.line(x - 1, y + 2, x + 1, y - 2, 'w').line(x, y + 2, x + 2, y - 2, 'l')),
    phase_blades: (d) => at(3, 5, (x, y, i) => d.disc(x, y, 2.2, 'c').disc(x + 0.8, y + (i ? -0.8 : 1), 1.5, 'k')),
    arrives_yesterday: (d) => d.stamp('clock', 1, 1, 'l').line(14, 5, 5, 14, 'w', 2).line(14, 11, 11, 14, 'c', 2),
  },
  repo_agent: {
    shadow_hand: (d) => d.stamp('hand', 1, 4, 'p', 'k').stamp('coin', 9, 2, 'y', 'o'),
    shadowstep: (d) => d.stamp('runner', 1, 5, 'k').stamp('runner', 7, 3, 'v'),
    creeping_dread: (d) => { d.disc(7.5, 7, 3.6, 'k').stamp('dot', 5, 6, 'r').stamp('dot', 9, 6, 'r'); at(7, 6.4, (x, y) => d.line(7.5, 8, x, y + 1, 'p')); d.disc(7.5, 7, 2.8, 'k').stamp('dot', 5, 6, 'r').stamp('dot', 9, 6, 'r'); },
    frontstab: (d) => d.blade(12, 1, 6, 7).stamp('drop', 1, 7, 'r', 'w').stamp('star', 10, 9, 'v'),
    unmask: (d) => d.stamp('mask', 1, 2, 'v').line(11, 8, 14, 14, 'w').line(9, 11, 11, 15, 'w'),
    arcane_mugging: (d) => d.stamp('fist', 1, 6, 'v', 'p').stamp('star', 9, 1, 'y').stamp('coin', 9, 8, 'y', 'o'),
    vanishing_act: (d) => { for (let y = 1; y < 15; y += 2) d.line(4 + (y % 4), y, 11 - (y % 4), y, y < 8 ? 'v' : 'p'); d.disc(4, 13, 2, 's').disc(11, 13, 2.4, 's').disc(8, 14, 2, 'w'); },
    daylight_robbery: (d) => d.disc(7.5, 5, 3, 'y').line(7, 0, 7, 0, 'y').line(1, 5, 2, 5, 'y').line(13, 5, 14, 5, 'y').stamp('mask', 3, 6, 'k').stamp('dot', 5, 8, 'w').stamp('dot', 9, 8, 'w'),
  },
  line_cook: {
    thousand_cuts: (d) => { for (let i = 0; i < 5; i += 1) d.line(2 + i * 2, 13 - (i % 2) * 2, 6 + i * 2, 3 - (i % 2), i % 2 ? 'r' : 'w'); },
    sear: (d) => d.stamp('flame', 4, 1, 'o', 'y').line(1, 13, 14, 13, 's').line(1, 11, 3, 13, 's'),
    stoke: (d) => d.stamp('flame', 0, 5, 'r', 'o').stamp('flame', 8, 5, 'r', 'o').stamp('flame', 4, 2, 'o', 'y'),
    small_flaming_sword: (d) => d.blade(12, 1, 4, 9).stamp('drop', 9, 4, 'o', 'y').stamp('drop', 6, 0, 'r', 'y'),
    wildfire: (d) => { for (const [x, y] of [[0, 0], [6, 1], [11, 0], [2, 8], [8, 7]]) d.stamp('drop', x, y, 'o', 'y'); },
    cleave: (d) => d.ring(5, 12, 9.5, 'w', 2.4).ring(5, 12, 7.6, 's', 1).box(0, 13, 16, 3, '.').box(0, 0, 2, 16, '.'),
    hearthfire: (d) => d.stamp('mug', 4, 3, 'e', 'r').line(2, 13, 13, 13, 'o').line(4, 14, 11, 14, 'y'),
    too_many_swords: (d) => d.blade(3, 0, 1, 9).blade(8, 0, 7, 10).blade(12, 0, 12, 9),
  },
  barber: {
    lacerate: (d) => d.line(1, 13, 13, 1, 'r', 3).line(2, 13, 14, 1, 'w'),
    flurry: (d) => { for (let i = 0; i < 4; i += 1) d.line(1, 2 + i * 4, 12, i * 4 + 1, i % 2 ? 's' : 'w').line(12, i * 4 + 1, 14, i * 4 + 1, 'r'); },
    dread_whisper: (d) => d.stamp('lips', 1, 5, 'r', 'k').line(12, 4, 12, 9, 'v').line(14, 2, 14, 11, 'v'),
    elective_bloodletting: (d) => d.stamp('drop', 6, 1, 'r', 'w').line(1, 10, 14, 10, 's').line(2, 11, 13, 11, 'w').box(4, 12, 8, 2, 'r'),
    precise_incision: (d) => { for (let x = 0; x < 16; x += 4) d.box(x, 11, 2, 1, 'w'); d.line(0, 7, 15, 7, 'r').blade(9, 0, 8, 3); },
    hamstring: (d) => d.stamp('boot', 5, 3, 't', 'k').line(1, 9, 14, 5, 'w', 2).line(2, 10, 14, 6, 'r'),
    bloodlust: (d) => d.stamp('heart', 4, 5, 'r', 'w').ring(7.5, 7.5, 6.6, 'r', 1).line(0, 0, 3, 3, 'w').line(15, 0, 12, 3, 'w'),
    the_usual: (d) => d.disc(11, 4, 3.4, 'r').line(0, 12, 15, 8, 'w', 2).line(0, 13, 15, 9, 's').box(0, 14, 16, 1, 'k'),
  },
  exterminator: {
    miasma: (d) => d.disc(4, 9, 3, 'g').disc(9, 7, 3.6, 'l').disc(12, 11, 2.6, 'g').stamp('dot', 7, 6, 'k').stamp('dot', 10, 6, 'k'),
    quagmire: (d) => d.box(0, 9, 16, 5, 't').line(1, 10, 5, 10, 'g').line(8, 12, 13, 12, 'g').stamp('boot', 5, 3, 'l', 'g').box(4, 9, 8, 2, 't'),
    wasting_curse: (d) => d.stamp('skull', 7, 2, 'l').line(1, 13, 6, 9, 'g', 2).line(3, 14, 8, 10, 'p'),
    plague_cloud: (d) => d.disc(4, 5, 3.4, 'g').disc(11, 5, 3.4, 'g').disc(7.5, 4, 3.4, 'l').stamp('person', 5, 7, 'k'),
    bone_snare: (d) => d.stamp('jaw', 3, 5, 'w').line(0, 14, 15, 14, 't').line(2, 2, 4, 4, 'r').line(13, 2, 11, 4, 'r'),
    chitin_shell: (d) => d.disc(7.5, 8, 6, 'g').line(7, 2, 7, 14, 'k').line(2, 7, 13, 7, 'k').line(3, 11, 12, 11, 'k').line(4, 4, 11, 4, 'l'),
    pestilence: (d) => { d.ring(7.5, 7.5, 6.6, 'g', 1.3); at(8, 4, (x, y) => d.stamp('dot', x, y, 'l')); d.stamp('dot', 7, 7, 'k'); },
    undiluted_venom: (d) => d.stamp('bottle', 4, 1, 's', 'l').stamp('skull', 4, 8, 'k').box(0, 15, 16, 1, 'l'),
  },
  pyrotechnician: {
    cinder_bolt: (d) => d.disc(11, 5, 3.4, 'o').disc(11, 5, 1.8, 'y').line(1, 14, 8, 8, 'r', 2).line(1, 11, 7, 6, 'o').line(5, 15, 10, 9, 'o'),
    scatterflame: (d) => at(5, 5.4, (x, y) => d.disc(x, y, 1.9, 'o').disc(x, y, 0.8, 'y')),
    thunderclap: (d) => { at(8, 7, (x, y, i) => d.line(7.5, 7.5, x, y, i % 2 ? 'o' : 'y')); d.disc(7.5, 7.5, 3, 'w'); },
    smokescreen: (d) => d.disc(4, 10, 3.4, 'd').disc(10, 10, 4, 's').disc(7, 5, 3.4, 's').disc(12, 5, 2.4, 'd').disc(8, 9, 1.8, 'w'),
    firestorm: (d) => { for (const [x, y] of [[2, 2], [8, 0], [13, 3], [5, 8], [11, 9]]) d.line(x + 2, y, x - 1, y + 3, 'r').disc(x - 1, y + 4, 1.7, 'o').stamp('dot', x - 1, y + 4, 'y'); },
    short_fuse: (d) => d.stamp('bomb', 3, 4, 'd', 'w').stamp('star', 10, 1, 'y'),
    steam_vent: (d) => { for (const x of [3, 7, 11]) d.line(x, 10, x + 2, 7, 'w', 2).line(x + 2, 7, x, 4, 'c', 2).line(x, 4, x + 1, 1, 'w'); d.box(1, 12, 14, 2, 'd'); },
    small_supernova: (d) => { at(12, 7.4, (x, y, i) => d.line(7.5, 7.5, x, y, i % 2 ? 'r' : 'o')); d.disc(7.5, 7.5, 4.4, 'y').disc(7.5, 7.5, 2.4, 'w'); },
  },
  notary: {
    rune_of_doubt: (d) => d.ring(7.5, 7.5, 6.4, 'e', 1.1).line(5, 4, 9, 4, 'w', 2).line(9, 5, 7, 8, 'w', 2).stamp('dot', 7, 11, 'w'),
    binding_seal: (d) => d.disc(7.5, 6, 4.4, 'r').ring(7.5, 6, 2.4, 'k', 0.9).line(4, 10, 3, 15, 'r', 2).line(10, 10, 11, 15, 'r', 2),
    fine_print: (d) => { d.box(2, 1, 12, 14, 'w'); for (let y = 3; y < 14; y += 2) d.line(4, y, y % 4 === 3 ? 11 : 9, y, y > 9 ? 'r' : 'd'); },
    seal_of_approval: (d) => d.disc(7.5, 7.5, 6, 'e').line(4, 7, 6, 10, 'w', 2).line(6, 10, 11, 4, 'w', 2),
    compulsion: (d) => { for (const [x, y] of [[4, 4], [8, 8], [11, 12]]) d.ring(x, y, 2.4, 'e', 1.1); d.line(13, 1, 13, 5, 'r').line(13, 7, 13, 7, 'r'); },
    bulk_curse: (d) => d.stamp('scroll', 1, 1, 'w', 'e').stamp('scroll', 5, 6, 'v', 'p'),
    binding_circle: (d) => { d.ring(7.5, 7.5, 6.8, 'e', 1); at(5, 6.4, (x, y, i) => { const a = ((i + 2) * Math.PI * 2) / 5; d.line(x, y, 7.5 + Math.sin(a) * 6.4, 7.5 - Math.cos(a) * 6.4, 'r'); }); },
    null_and_void: (d) => d.stamp('scroll', 3, 3, 'w', 'e').line(1, 1, 14, 14, 'r', 2).line(14, 1, 1, 14, 'r', 2),
  },
  auditor: {
    evil_eye: (d) => d.stamp('eye', 2, 4, 'p', 'r').line(3, 1, 5, 2, 'v').line(12, 1, 10, 2, 'v'),
    ill_omen: (d) => d.line(1, 4, 5, 7, 'k', 2).line(5, 7, 7, 5, 'k', 2).line(8, 5, 10, 7, 'k', 2).line(10, 7, 14, 4, 'k', 2).stamp('skull', 4, 8, 'v'),
    foreseen_delay: (d) => d.stamp('clock', 4, 6, 'v').stamp('eye', 2, 0, 'p', 'b'),
    prophecy_of_knives: (d) => { for (const [x, y] of [[2, 1], [7, 4], [12, 0]]) d.line(x, y, x, y + 2, 't').box(x - 1, y + 3, 3, 1, 'e').line(x, y + 4, x, y + 9, 'w'); },
    clarity: (d) => d.stamp('gem', 4, 6, 'c').stamp('star', 1, 1, 'w').stamp('star', 10, 0, 'w'),
    third_eye: (d) => d.stamp('eye', 2, 6, 'v', 'p').line(7, 0, 7, 4, 'y').line(2, 1, 4, 5, 'y').line(12, 1, 10, 5, 'y'),
    terrible_truth: (d) => d.stamp('bubble', 2, 2, 'w').line(7, 3, 7, 6, 'r').line(7, 8, 7, 8, 'r'),
    final_reckoning: (d) => { at(8, 6.6, (x, y) => d.stamp('dot', x, y, 'v')); d.stamp('skull', 4, 4, 'w'); },
  },
  day_trader: {
    lucky_guess: (d) => d.stamp('die', 4, 5, 'w').stamp('star', 10, 0, 'y').line(1, 2, 3, 4, 'y'),
    violent_transmutation: (d) => { d.box(1, 6, 7, 3, 'd').box(1, 9, 3, 4, 't'); for (const y of [2, 7, 12]) d.disc(12, y, 1.6, 'y'); d.line(8, 6, 10, 3, 'o').line(8, 8, 10, 11, 'o'); },
    pick_an_element: (d) => d.disc(4, 4, 2.7, 'o').disc(11, 4, 2.7, 'c').disc(4, 11, 2.7, 'l').disc(11, 11, 2.7, 'v'),
    charmed_life: (d) => { for (const [x, y] of [[5, 5], [10, 5], [5, 10], [10, 10]]) d.disc(x, y, 2.5, 'g'); d.line(8, 9, 12, 15, 'l'); },
    beginners_luck: (d) => { d.stamp('up', 5, 1, 'y'); for (let i = 0; i < 4; i += 1) d.box(1 + i * 4, 13 - i * 2, 3, 2 + i * 2, i > 1 ? 'l' : 'g'); },
    expensive_jinx: (d) => d.stamp('coin', 1, 1, 'y', 'o').stamp('coin', 8, 4, 'y', 'o').stamp('skull', 2, 8, 'v'),
    wishing_well: (d) => d.box(2, 8, 12, 6, 's').line(2, 10, 13, 10, 'd').line(4, 8, 11, 8, 'b').stamp('coin', 5, 0, 'y', 'o'),
    wheel_of_misfortune: (d) => { d.ring(7.5, 7.5, 6.6, 'e', 1.6); at(8, 5.4, (x, y, i) => d.line(7.5, 7.5, x, y, 'royb'[i % 4])); d.stamp('dot', 7, 7, 'w'); },
  },
  process_server: {
    marked_for_later: (d) => d.line(2, 2, 13, 13, 'r', 2).line(13, 2, 2, 13, 'r', 2).ring(7.5, 7.5, 6.9, 'v', 1),
    lie_in_wait: (d) => d.box(0, 9, 16, 6, 'k').stamp('dot', 4, 6, 'v').stamp('dot', 10, 6, 'v').ring(7.5, 10, 7, 'p', 1.4).box(0, 11, 16, 5, 'k'),
    shoulder_tap: (d) => d.stamp('person', 1, 6, 's').stamp('hand', 7, 0, 'p', 'k'),
    sever: (d) => { for (const y of [3, 7, 11]) d.line(3, y + 2, 13, y - 1, 'v', 2).line(4, y + 2, 13, y - 1, 'w'); },
    summons: (d) => d.box(1, 4, 11, 8, 'w').line(1, 4, 6, 8, 'd').line(11, 4, 6, 8, 'd').stamp('up', 10, 9, 'p'),
    stab_then_stab: (d) => d.blade(6, 1, 2, 8, 'v').blade(13, 1, 9, 8, 'v'),
    void_cloak: (d) => { d.disc(7.5, 5, 4, 'k').stamp('dot', 5, 4, 'v').stamp('dot', 9, 4, 'v'); for (let y = 8; y < 15; y += 1) d.line(7 - (y - 5) / 1.6, y, 8 + (y - 5) / 1.6, y, 'k'); d.ring(7.5, 5, 4.4, 'p', 1); },
    oblivion: (d) => d.disc(7.5, 7.5, 7, 'p').disc(7.5, 7.5, 5.4, 'k').disc(7.5, 7.5, 1.3, 'w'),
  },
  temp: {
    entry_level_smite: (d) => d.stamp('bolt', 5, 1, 'y').box(3, 10, 9, 1, 's').box(5, 12, 5, 1, 'd'),
    mana_trickle: (d) => d.stamp('drop', 6, 1, 'b', 'w').stamp('plus', 3, 10, 'c').stamp('plus', 10, 9, 'c'),
    mend_sort_of: (d) => d.stamp('heart', 4, 4, 'r', 'v').line(3, 6, 12, 9, 'e', 2).line(12, 4, 4, 10, 'e'),
    minor_ward: (d) => d.stamp('shield', 3, 3, 's', 'd').line(5, 6, 9, 6, 'w'),
    mild_dread: (d) => d.stamp('sad', 4, 4, 'v').stamp('drop', 12, 2, 'c', 'w'),
    volunteer_target: (d) => d.stamp('person', 5, 6, 's').stamp('hand', 9, 0, 'w', 'w').ring(4, 4, 3, 'r', 1),
    group_cantrip: (d) => d.disc(3, 9, 2.4, 'r').disc(12, 9, 2.4, 'l').disc(7.5, 4, 2.4, 'b').line(3, 13, 12, 13, 's'),
    jack_of_all_spells: (d) => d.stamp('flame', 0, 0, 'o', 'y').stamp('bolt', 9, 0, 'y').stamp('drop', 2, 8, 'c', 'w').stamp('star', 9, 9, 'v'),
  },
  paramedic: {
    healing_light: (d) => { d.stamp('cross', 5, 3, 'w'); at(8, 7, (x, y) => d.stamp('dot', x, y, 'y')); d.line(3, 14, 12, 14, 'y'); },
    cleansing_touch: (d) => d.stamp('hand', 4, 5, 'e', 'w').stamp('star', 1, 0, 'y').stamp('star', 10, 0, 'w'),
    not_yet: (d) => d.stamp('skull', 1, 4, 's').stamp('hand', 7, 5, 'y', 'w'),
    radiance: (d) => { at(12, 7.4, (x, y, i) => d.line(7.5, 7.5, x, y, i % 2 ? 'y' : 'w')); d.disc(7.5, 7.5, 3, 'y'); },
    quicken: (d) => d.stamp('boot', 5, 4, 'w', 'y').line(0, 5, 3, 5, 'y').line(1, 8, 3, 8, 'y').line(9, 2, 13, 0, 'w').line(10, 4, 14, 3, 'w'),
    do_some_harm: (d) => d.line(1, 14, 11, 4, 'w', 2).stamp('cross', 9, 0, 'r').line(3, 14, 12, 5, 'y'),
    sanctuary: (d) => { for (let i = 0; i < 6; i += 1) d.line(7 - i, 1 + i, 8 + i, 1 + i, 'e'); d.box(3, 7, 10, 7, 'w').box(6, 9, 4, 5, 't').line(1, 14, 14, 14, 'y'); },
    death_appealed: (d) => d.stamp('gavel', 1, 0, 'y', 'e').stamp('skull', 8, 8, 'w'),
  },
  lifeguard: {
    water_jet: (d) => d.box(0, 6, 11, 4, 'b').box(0, 7, 12, 2, 'w').line(12, 3, 14, 1, 'c').line(13, 7, 15, 7, 'c').line(12, 12, 14, 14, 'c'),
    lifeline: (d) => d.ring(7.5, 6.5, 4.6, 'r', 2.8).box(6, 1, 3, 3, 'w').box(6, 9, 3, 3, 'w').line(11, 11, 14, 15, 'e'),
    compact_tidal_wave: (d) => d.disc(9, 8, 6, 'b').disc(12, 9, 4, '.').line(2, 13, 14, 13, 'b', 2).ring(9, 8, 6, 'w', 1).box(12, 9, 4, 4, '.').box(0, 14, 16, 2, 'b'),
    wash_ashore: (d) => d.box(0, 11, 16, 4, 'e').disc(3, 10, 3, 'b').disc(8, 11, 2.4, 'c').stamp('person', 9, 2, 'w'),
    breath_of_life: (d) => { for (const [x, y, r] of [[5, 11, 3], [10, 7, 2.4], [6, 3, 1.6]]) d.ring(x, y, r, 'c', 1).stamp('dot', x - 1, y - 1, 'w'); },
    undertow: (d) => { for (let i = 0; i < 46; i += 1) { const a = i * 0.36; const r = 7 - i * 0.14; d.line(7.5 + Math.cos(a) * r, 7.5 + Math.sin(a) * r, 7.5 + Math.cos(a) * r, 7.5 + Math.sin(a) * r, i % 5 ? 'b' : 'w', 2); } },
    slippery_when_cursed: (d) => { for (let i = 0; i < 12; i += 1) d.line(7 - i / 2, 2 + i, 8 + i / 2, 2 + i, 'y'); d.stamp('runner', 4, 5, 'k'); },
    high_tide: (d) => { for (const y of [3, 8, 13]) for (let x = 0; x < 16; x += 1) d.line(x, y + Math.round(Math.sin(x * 0.9) * 1.3), x, y + 2, y === 3 ? 'w' : y === 8 ? 'c' : 'b'); },
  },
  pharmacist: {
    combat_stim: (d) => d.stamp('needle', 3, 4, 's', 'r').stamp('up', 10, 1, 'y'),
    side_effects: (d) => d.stamp('bottle', 1, 2, 's', 'g').stamp('sad', 7, 7, 'l'),
    tranq_dart: (d) => d.line(3, 12, 11, 4, 's', 2).line(11, 4, 14, 1, 'w').stamp('dot', 2, 12, 'r').line(1, 10, 3, 12, 'r').line(4, 14, 2, 13, 'r').line(1, 2, 5, 2, 'v').line(5, 2, 1, 6, 'v').line(1, 6, 5, 6, 'v'),
    generic_potion: (d) => d.stamp('bottle', 5, 3, 's', 'r').box(5, 9, 6, 2, 'w'),
    mana_tonic: (d) => d.stamp('bottle', 5, 3, 's', 'b').stamp('star', 0, 1, 'c').stamp('star', 11, 0, 'c'),
    bottled_paralysis: (d) => d.stamp('bottle', 5, 3, 's', 'y').stamp('bolt', 0, 1, 'w').stamp('bolt', 10, 6, 'w'),
    acid_flask: (d) => d.stamp('bottle', 5, 0, 's', 'l').disc(3, 13, 2, 'l').disc(8, 13, 2.8, 'l').disc(13, 13, 1.6, 'g').stamp('dot', 7, 12, 'k'),
    untested_panacea: (d) => d.stamp('bottle', 5, 4, 's', 'v').line(6, 1, 8, 0, 'w').line(9, 0, 9, 2, 'w').line(8, 3, 8, 3, 'w').stamp('plus', 1, 6, 'l').stamp('plus', 12, 6, 'r'),
  },
  grief_counselor: {
    probing_question: (d) => d.stamp('brain', 1, 6, 'v', 'p').line(11, 1, 13, 1, 'w', 2).line(14, 2, 13, 4, 'w').line(12, 5, 12, 6, 'w', 2).line(12, 8, 12, 8, 'w', 2),
    psychic_wail: (d) => d.stamp('mouth', 3, 5, 'v').ring(7.5, 7.5, 7.2, 'w', 1),
    projection: (d) => d.stamp('sad', 0, 1, 's').stamp('sad', 8, 7, 'v').line(8, 3, 12, 5, 'w'),
    intrusive_thought: (d) => d.disc(8, 5, 4.4, 'w').disc(3, 11, 1.8, 'w').disc(1, 14, 0.8, 'w').stamp('dot', 6, 4, 'r').stamp('dot', 9, 4, 'r'),
    mind_shield: (d) => d.stamp('shield', 3, 3, 'v', 'p').stamp('brain', 3, 4, 'w', 's'),
    five_stages: (d) => { for (let i = 0; i < 5; i += 1) d.box(1 + i * 3, 3 + i * 2, 2, 11 - i * 2, 'royvb'[i]); },
    weaponized_calm: (d) => d.stamp('glad', 4, 5, 'v').blade(14, 0, 12, 8).line(1, 2, 5, 2, 'c'),
    ego_death: (d) => d.stamp('crown', 3, 1, 'y', 'r').stamp('skull', 4, 7, 'v').line(1, 15, 14, 15, 'p'),
  },
  roadie: {
    sonic_spike: (d) => { d.stamp('note', 0, 5, 'w'); for (let i = 0; i < 3; i += 1) d.line(9 + i * 2, 5 - i * 2, 9 + i * 2, 10 + i * 2, 'v'); },
    fanfare: (d) => d.stamp('horn', 4, 4, 'y', 'o').line(1, 1, 3, 3, 'w').line(13, 1, 12, 2, 'w'),
    dissonance: (d) => d.stamp('note', 1, 1, 'w').stamp('note', 8, 7, 'r').line(2, 14, 13, 2, 'k'),
    healing_frequency: (d) => { d.line(0, 8, 4, 8, 'l').line(4, 8, 6, 3, 'l').line(6, 3, 9, 13, 'l').line(9, 13, 11, 8, 'l').line(11, 8, 15, 8, 'l').stamp('heart', 8, 0, 'r', 'w'); },
    resonance: (d) => d.ring(5, 7.5, 4.4, 'v', 1).ring(10, 7.5, 4.4, 'c', 1).stamp('dot', 7, 7, 'w'),
    wall_of_sound: (d) => { for (const y of [1, 8]) d.box(3, y, 10, 6, 'd').disc(7.5, y + 2.5, 2.2, 'k').stamp('dot', 7, y + 2, 'v'); },
    crescendo: (d) => { for (let i = 0; i < 12; i += 1) d.line(2 + i, 8 - i / 2, 2 + i, 8 - i / 2, 'w').line(2 + i, 8 + i / 2, 2 + i, 8 + i / 2, 'w'); d.stamp('note', 7, 5, 'v'); },
    drop_the_bass: (d) => d.stamp('note', 4, 1, 'v').ring(7.5, 14, 4, 'w', 1).ring(7.5, 14, 7, 'p', 1).line(1, 14, 14, 14, 'w'),
  },
  influencer: {
    withering_glance: (d) => d.stamp('eye', 0, 1, 'v', 'g').line(10, 8, 14, 13, 'w').line(7, 9, 9, 14, 'w').stamp('dot', 13, 13, 't'),
    dazzle: (d) => { d.stamp('camera', 2, 7, 'd', 's'); at(6, 3.4, (x, y) => d.line(11, 4, x + 3.5, y - 3.5, 'w')); },
    borrowed_glory: (d) => d.stamp('crown', 3, 4, 'y', 'r').ring(7.5, 6.5, 7, 'v', 1).line(4, 12, 11, 12, 'e'),
    prismatic_surprise: (d) => { [...'royb'].forEach((color, i) => d.line(8, 6 + i, 15, 2 + i * 3, color, 2)); d.line(0, 7, 5, 7, 'w'); for (let i = 0; i < 7; i += 1) d.line(5, 4 + i, 5 + Math.min(i, 6 - i) + 1, 4 + i, 'c'); },
    mass_envy: (d) => { d.stamp('gem', 4, 5, 'l'); for (const [x, y] of [[0, 1], [12, 1], [0, 11], [12, 11]]) d.disc(x + 1.5, y + 1.5, 1.6, 'g').line(x + 1, y + 1, x + 1, y + 1, 'w'); },
    bask: (d) => { d.disc(12, 3, 3, 'y').line(1, 11, 5, 9, 'v', 2).line(5, 9, 12, 12, 'v', 2).line(1, 13, 14, 13, 'e').disc(3, 7, 1.6, 'e'); },
    scorching_remark: (d) => d.stamp('bubble', 2, 2, 'o').stamp('flame', 4, 0, 'r', 'y'),
    fall_from_grace: (d) => d.stamp('crown', 4, 9, 'y', 'r').line(2, 1, 2, 7, 'w').line(13, 1, 13, 7, 'w').line(7, 0, 7, 5, 'v', 2).line(1, 15, 14, 15, 's'),
  },
  auctioneer: {
    word_of_warning: (d) => d.stamp('bubble', 2, 3, 'y').line(6, 4, 6, 7, 'k', 2),
    word_of_force: (d) => { d.stamp('mouth', 0, 5, 'e'); for (let i = 0; i < 3; i += 1) d.line(10 + i * 2, 6 - i * 2, 10 + i * 2, 9 + i * 2, 'w'); },
    boast: (d) => d.stamp('crown', 3, 1, 'y', 'r').stamp('bubble', 2, 7, 'w').stamp('up', 5, 8, 'r'),
    unpronounceable_word: (d) => d.stamp('bubble', 2, 3, 'w').line(4, 5, 5, 7, 'r').line(7, 7, 7, 5, 'p').line(9, 5, 11, 7, 'g').line(5, 5, 5, 5, 'b'),
    tongue_twister: (d) => { d.stamp('lips', 3, 1, 'r', 'k'); for (let y = 4; y < 15; y += 1) d.line(7 + Math.round(Math.sin(y * 1.1) * 3), y, 7 + Math.round(Math.sin(y * 1.1) * 3), y, 'v', 2); },
    word_of_unbinding: (d) => d.ring(4, 8, 3, 's', 1.4).ring(12, 8, 3, 's', 1.4).line(7, 2, 9, 6, 'y').line(9, 9, 7, 14, 'y'),
    kind_word: (d) => d.stamp('bubble', 2, 3, 'w').stamp('heart', 4, 3, 'r', 'v'),
    echo_echo: (d) => d.stamp('gavel', 0, 0, 't', 'd').stamp('gavel', 6, 6, 'e', 's'),
  },
  stunt_double: {
    blood_price: (d) => d.stamp('drop', 1, 4, 'r', 'w').stamp('fist', 7, 5, 'e', 't').line(4, 1, 13, 1, 'r'),
    bonebreaker: (d) => d.stamp('bone', 0, 1, 'w').stamp('bone', 7, 7, 'w').line(9, 4, 6, 9, 'r', 2),
    scar_tissue: (d) => { d.line(2, 12, 13, 3, 'v', 2); for (let i = 0; i < 4; i += 1) d.line(3 + i * 3, 8 - i * 2, 5 + i * 3, 13 - i * 2, 'w'); },
    burn_with_me: (d) => d.stamp('flame', 0, 3, 'r', 'o').stamp('flame', 8, 3, 'r', 'o').stamp('person', 5, 5, 'w'),
    transfusion: (d) => d.box(4, 1, 8, 7, 's').box(5, 3, 6, 4, 'r').line(7, 8, 7, 11, 'r').line(7, 11, 12, 11, 'r').line(12, 11, 12, 15, 'r').stamp('plus', 6, 3, 'w'),
    open_vein: (d) => d.ring(12, 14, 11, 'w', 2).ring(12, 14, 9.4, 'r', 1.4).stamp('drop', 1, 7, 'r', 'w'),
    blood_oath: (d) => d.stamp('hand', 1, 2, 'e', 't').line(3, 7, 6, 9, 'r', 2).stamp('drop', 10, 7, 'r', 'w').stamp('star', 10, 1, 'y'),
    hurt_us_both: (d) => { at(10, 7.4, (x, y) => d.line(7.5, 7.5, x, y, 'r')); d.stamp('heart', 4, 5, 'w', 'r').line(7, 5, 6, 8, 'k').line(6, 8, 8, 10, 'k'); },
  },
  rodeo_clown: {
    over_here: (d) => d.stamp('ghost', 0, 5, 'p').stamp('person', 9, 4, 'w').line(9, 1, 13, 1, 'y').line(13, 1, 11, 3, 'y'),
    conjure_puddle: (d) => d.disc(5, 11, 4, 'b').disc(10, 12, 4, 'b').line(3, 10, 7, 10, 'c').stamp('drop', 9, 1, 'c', 'w').box(0, 15, 16, 1, '.'),
    several_of_me: (d) => d.stamp('mask', 0, 0, 'v').stamp('mask', 7, 3, 'p').stamp('mask', 2, 8, 'w'),
    phantom_pie: (d) => d.stamp('pie', 4, 6, 'e', 't').line(1, 2, 4, 5, 'v').line(6, 1, 7, 4, 'v').line(12, 2, 10, 4, 'v'),
    hex_of_tripping: (d) => d.stamp('boot', 3, 2, 'e', 'k').line(0, 11, 15, 11, 'v').stamp('star', 10, 4, 'y').stamp('dot', 13, 12, 'p'),
    cruel_jest: (d) => d.stamp('glad', 1, 2, 'y').line(10, 4, 14, 2, 'r').line(10, 7, 15, 7, 'r').line(10, 10, 14, 12, 'r'),
    switcheroo: (d) => d.line(2, 5, 13, 5, 'v', 2).line(11, 2, 14, 5, 'v').line(11, 8, 14, 5, 'v').line(2, 11, 13, 11, 'w', 2).line(4, 8, 1, 11, 'w').line(4, 14, 1, 11, 'w'),
    grand_illusion: (d) => { at(7, 5.6, (x, y, i) => d.stamp('dot', x - 0.5, y - 1, i % 2 ? 'v' : 'w').line(x - 0.5, y + 1, x + 0.5, y + 1, i % 2 ? 'p' : 's')); d.stamp('star', 5, 5, 'y'); },
  },
};

/** A class's colour, dark enough for a picture to stand on. */
function backOf(color) {
  return `#${[1, 3, 5].map((at_) => Math.round(parseInt(color.slice(at_, at_ + 2), 16) * 0.27 + 6)
    .toString(16).padStart(2, '0')).join('')}`;
}

export const CLASS_ICONS = Object.freeze(Object.fromEntries(Object.entries(PICTURES).flatMap(([cls, pictures]) => (
  Object.entries(pictures).map(([id, paint]) => {
    const draw = canvas();
    paint(draw);
    return [id, Object.freeze({ back: backOf(CLASSES[cls].color), rows: Object.freeze(draw.rows()) })];
  })))));
