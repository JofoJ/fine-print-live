// What each monster is made of, and so what it comes apart into: paper flies, metal rings
// and bounces, a prize loses its stuffing. A new monster needs one line in MADE_OF; one
// without a line breaks into plain bits of its own colors. How it sounds is madeOfSounds.js.

import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { lit } from './fxFamilies.js';
import { GLYPHS } from './glyphs.js';
import { SHAPES } from './spriteBatch.js';

const TAU = Math.PI * 2;

/**
 * By a monster's id, or by its name in small letters with underscores and no "the", whichever is found
 * first. The first material is most of it, and the rest are what else falls out.
 */
export const MADE_OF = Object.freeze({
  // Floor 1, Orientation
  intern: ['cloth', 'paper'],
  poster: ['paper', 'wood'],
  reply_all: ['paper'],
  shredder: ['metal', 'paper'],
  chair: ['metal', 'plush'],
  toner_wraith: ['ink'],
  executive_assistant: ['cloth', 'paper'],
  performance_review: ['paper', 'wood'],
  regional_manager: ['cloth', 'paper'],
  suggestion_box: ['wood', 'paper'],
  fun_coordinator: ['party', 'cloth'],
  icebreaker: ['ice'],
  auditor: ['paper', 'cloth'],
  discrepancy: ['paper'],
  courier: ['cloth', 'paper'],
  perseverance: ['paper', 'metal'],
  // Floor 2, The Lido Deck
  sample_pusher: ['food', 'cloth'],
  slush: ['ice'],
  hawker: ['paper', 'cloth'],
  neon_sign: ['machine', 'music'],
  pretzel: ['plush'],
  fryer_sludge: ['food'],
  side_order: ['cloth', 'party'],
  mall_cop: ['cloth', 'water'],
  combo_meal: ['cloth', 'party'],
  cabin_courier: ['cloth', 'paper'],
  captains_portrait: ['paper', 'wood'],
  // Floor 3, The Fairgrounds
  ticket_taker: ['paper', 'metal'],
  prize_plush: ['plush', 'party'],
  fried_thing: ['food'],
  carousel_horse: ['wood', 'tickets'],
  barker: ['paper', 'cloth'],
  reflection: ['glass'],
  stilt_walker: ['wood', 'cloth'],
  ride_operator: ['machine', 'metal'],
  ringmaster: ['party', 'cloth'],
  midway_courier: ['cloth', 'tickets'],
  grand_prize: ['paper', 'plush'],
  // Floor 4, The Archive
  loose_page: ['paper'],
  grimoire: ['paper', 'fire'],
  ink_blot: ['ink'],
  bookend: ['stone'],
  shusher: ['cloth', 'paper'],
  reading_lamp: ['glass', 'fire'],
  footnote: ['paper'],
  index: ['wood', 'paper'],
  head_librarian: ['paper', 'cloth'],
  // Floor 5, Departures
  carry_on: ['luggage'],
  scanner_drone: ['machine', 'glass'],
  unattended_bag: ['luggage', 'fire'],
  gate_agent: ['machine', 'cloth'],
  grey_tourist: ['photos', 'cloth'],
  jet_lag: ['magic'],
  cargo_loader: ['metal', 'machine'],
  customs_officer: ['paper', 'machine'],
  autopilot: ['machine', 'glass'],
  // Floor 6, The Gated Community
  hedge_knight: ['leaves', 'metal'],
  lawn_gnome: ['clay'],
  neighborhood_watch: ['glass', 'magic'],
  retired_wizard: ['magic', 'cloth'],
  crypt_tenant: ['bones'],
  garden_hydra: ['water', 'leaves'],
  lawn_unicorn: ['magic', 'leaves'],
  toll_troll: ['stone', 'tickets'],
  chairdragon: ['fire', 'paper'],
  // Floor 7, The Blocks
  aftermarket: ['metal', 'machine'],
  tinkerer: ['machine', 'cloth'],
  extended_warranty: ['metal', 'paper'],
  factory_reset: ['machine', 'metal'],
  vendetta: ['machine', 'food'],
  expired_meter: ['metal', 'tickets'],
  keep_the_change: ['machine', 'water'],
  out_of_order: ['glass', 'plush'],
  backup_singer: ['music', 'cloth'],
  feedback: ['machine', 'music'],
  opening_act: ['music', 'party'],
  headliner: ['music', 'magic'],
  stringer: ['glass', 'metal'],
  kingpin: ['cloth', 'glass'],
  // Floor 8, Backstage
  counterweight: ['metal', 'stone'],
  limelight: ['glass', 'metal'],
  stand_in: ['cloth', 'glass'],
  trapdoor: ['wood', 'metal'],
  pantomime_half: ['plush', 'cloth'],
  breakaway: ['glass', 'wood'],
  safety_curtain: ['metal', 'cloth'],
  dress_rehearsal: ['cloth', 'party'],
  prop_master: ['wood', 'cloth'],
  // Floor 9, the Eviction
  bailiff: ['metal', 'paper'],
  process_server: ['paper', 'cloth'],
  removal_golem: ['wood', 'metal'],
  flat_packed: ['wood', 'paper'],
  dust_sheet: ['cloth', 'magic'],
  distressed_chair: ['wood', 'plush'],
  auction_gavel: ['wood', 'metal'],
  the_surveyor: ['metal', 'wood'],
  the_undersigned: ['cloth', 'paper'],
  // Floor 10, Undertow
  damp_acolyte: ['cloth', 'water'],
  rehoused_hermit: ['stone', 'clay'],
  votive_angler: ['bones', 'fire'],
  live_bell_rope: ['cloth', 'metal'],
  limpet_choir: ['clay', 'music'],
  rose_window: ['glass', 'magic'],
  barnacled_pew: ['wood', 'clay'],
  diving_oracle: ['metal', 'water'],
  the_high_tide: ['water', 'wood'],
  // Floor 11, Low Orbit
  unoccupied_suit: ['cloth', 'metal'],
  the_vacuum: ['machine', 'cloth'],
  slack_tether: ['cloth', 'metal'],
  the_ballast: ['metal', 'stone'],
  freeze_dried_dinner: ['food', 'ice'],
  lapsed_satellite: ['machine', 'glass'],
  night_shift: ['cloth', 'glass'],
  life_support: ['machine', 'metal'],
  mission_control: ['machine', 'music'],
  // Floor 12, Holding Over
  deputized_goose: ['plush'],
  misfiled_turnip: ['food', 'leaves'],
  careful_porter: ['cloth', 'wood'],
  next_in_line: ['cloth', 'paper'],
  the_autocue: ['machine', 'glass'],
  sincere_regret: ['cloth', 'leaves'],
  loose_ribbon: ['cloth'],
  second_in_possession: ['cloth', 'magic'],
  the_receiver: ['cloth', 'paper'],
  // Floor 13, The Glasshouse
  the_climber: ['leaves', 'wood'],
  delayed_bulb: ['food', 'leaves'],
  full_snapdragon: ['leaves', 'fire'],
  nodding_poppy: ['leaves', 'magic'],
  the_pruner: ['machine', 'metal'],
  heavy_can: ['metal', 'water'],
  the_dimmer: ['cloth', 'glass'],
  head_gardener: ['machine', 'clay'],
  the_perennial: ['leaves', 'party'],
  // Floor 14, The Giant's Kitchen
  knighted_silverfish: ['metal', 'wood'],
  larder_moth: ['cloth', 'plush'],
  loose_peppercorn: ['stone', 'fire'],
  unset_jelly: ['food', 'glass'],
  unattached_lid: ['metal'],
  bitter_gingerbread: ['food', 'party'],
  overworked_whisk: ['metal', 'plush'],
  resident_mouse: ['plush', 'metal'],
  second_helping: ['food', 'clay'],
  // Floor 15, Lesser Haven: Double Booked
  goody_bag: ['paper', 'party'],
  fond_mascot: ['plush', 'party'],
  keen_choreographer: ['cloth', 'party'],
  load_bearing_letter: ['plush', 'metal'],
  balloon_man: ['party', 'cloth'],
  nightly_hoofer: ['cloth', 'glass'],
  unabridged_soprano: ['cloth', 'metal'],
  the_warm_up: ['cloth', 'party'],
  rest_of_the_act: ['cloth', 'plush'],
  the_other_host: ['cloth', 'party'],
});

const slugOf = (name) => name.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, '_');

/** The materials of a kind of monster, the most of it first. None for one that nobody has written a line for. */
export function madeOf(kind) {
  if (Object.hasOwn(MADE_OF, kind)) return MADE_OF[kind];
  const name = LIVE_MONSTERS[kind]?.name;
  return (name && Object.hasOwn(MADE_OF, slugOf(name)) && MADE_OF[slugOf(name)]) || [];
}

/**
 * The ways a piece moves: `flutter` falls as paper does, `bounce` as something hard, `drift` hangs in the
 * air, `heavy` drops where it was.
 */
const WAYS = Object.freeze({
  flutter: { out: 2.6, up: [1.6, 3.6], gravity: 4.6, drag: 1.6, sway: 1, life: [1, 1.7] },
  bounce: { out: 4, up: [2.6, 5.2], gravity: 12, bounce: true, spin: 11, life: [0.8, 1.2] },
  drift: { out: 1.8, up: [0.8, 2.2], gravity: 0.9, drag: 1.9, sway: 0.5, life: [0.8, 1.4] },
  heavy: { out: 2, up: [1.4, 3], gravity: 13, bounce: true, spin: 4, life: [0.9, 1.3] },
});

/**
 * The pieces of each material: [picture, or a shape by name; how many; size in metres; way; colors, or none
 * for the monster's own]. `also` is one more thing from the recipes, given the place.
 */
export const MATERIALS = Object.freeze({
  cloth: { pieces: [['button', 3, 0.3, 'bounce', ['#e9e0c8', '#a9b4d6']], ['chip', 6, 0.26, 'flutter']] },
  paper: { pieces: [['page', 6, 0.42, 'flutter', ['#f4ead2', '#fffaf0']], ['memo', 3, 0.34, 'flutter', ['#fff08a', '#f4ead2']]] },
  metal: { pieces: [['gear', 3, 0.42, 'bounce', ['#aeb9c6', '#d5dbe4']], ['spring', 2, 0.42, 'bounce', ['#d5dbe4']], ['shard', 4, 0.32, 'bounce', ['#8f9aa8']]], also: (recipes, { x, y, z }) => recipes.streaks(x, y, z, '#ffd98a', 9, { speed: 6, size: 0.05, up: 3 }) },
  machine: { pieces: [['gear', 3, 0.42, 'bounce', ['#c7d0da']], ['shard', 3, 0.3, 'bounce']], also: (recipes, { x, y, z }) => { recipes.bolts(x, y, z, 5, { reach: 0.9 }); recipes.puffs(x, y, z, 3, { color: '#4a4c55', rise: 1.6, life: 0.8 }); } },
  plush: { pieces: [['button', 2, 0.32, 'bounce', ['#2b2530', '#e9e0c8']]], also: (recipes, { x, y, z }) => recipes.puffs(x, y, z, 12, { color: '#fbf6ec', opacity: 0.95, size: 0.17, speed: 3.4, rise: 1.6, life: 1 }) },
  food: { pieces: [['slice', 3, 0.42, 'heavy', ['#f2c46a', '#e7a54e']], ['chip', 6, 0.2, 'heavy', ['#f2d08a', '#c98c46']]], also: (recipes, { x, y, z }) => { recipes.drops(x, y, z, 9, { color: '#e9b85a', speed: 2.8 }); recipes.mark(x, z, 0.85, '#6b4a1c', { life: 2.4 }); } },
  ice: { pieces: [['shard', 9, 0.4, 'bounce', ['#c9f1ff', '#8fd6f5', '#ffffff']]], also: (recipes, { x, y, z }) => recipes.puffs(x, y - 0.3, z, 4, { color: '#dff6ff', opacity: 0.5 }) },
  ink: { pieces: [], also: (recipes, { x, y, z }) => { recipes.puffs(x, y, z, 9, { color: '#17141f', opacity: 0.85, size: 0.3, speed: 2.4, life: 0.8 }); recipes.drops(x, y, z, 10, { color: '#2c2540', speed: 3.2 }); recipes.mark(x, z, 1.05, '#0d0b14', { life: 3, opacity: 0.65 }); } },
  wood: { pieces: [['shard', 6, 0.42, 'bounce', ['#9a6a3c', '#c08a4e']], ['chip', 7, 0.24, 'bounce', ['#b07a44', '#7c5230']]] },
  glass: { pieces: [['shard', 10, 0.36, 'bounce', ['#dff4ff', '#a9d8ef', '#ffffff']]], also: (recipes, { x, y, z }) => recipes.motes(x, y, z, 7, { color: '#ffffff', spread: 0.6, rise: 0.6, size: 0.06 }) },
  stone: { pieces: [['brick', 5, 0.42, 'heavy', ['#a9a49a', '#8b867d']], ['chip', 6, 0.3, 'heavy', ['#98938a', '#bdb8ad']]], also: (recipes, { x, z }) => recipes.puffs(x, 0.15, z, 7, { size: 0.34, speed: 2.4 }) },
  clay: { pieces: [['shard', 7, 0.38, 'bounce', ['#d9a06c', '#f1ddc0']], ['chip', 6, 0.24, 'bounce']], also: (recipes, { x, z }) => recipes.puffs(x, 0.2, z, 4, { color: '#dcc3a0', size: 0.26 }) },
  leaves: { pieces: [['leaf', 11, 0.4, 'flutter', ['#6fae4a', '#93cc5c', '#4d8a3a']]] },
  bones: { pieces: [['bone', 6, 0.44, 'bounce', ['#efe6cf', '#d6cbb0']], ['skull', 1, 0.6, 'heavy', ['#efe6cf']]], also: (recipes, { x, z }) => recipes.puffs(x, 0.2, z, 6, { color: '#a89f8c', size: 0.3 }) },
  water: { pieces: [], also: (recipes, { x, y, z }) => { recipes.drops(x, y, z, 18, { speed: 3.4, up: 5, size: 0.09 }); recipes.pool(x, z, 1.4, '#62bfff', { life: 1, opacity: 0.5 }); } },
  party: { pieces: [['chip', 14, 0.2, 'flutter', ['#ffd84a', '#59d8ff', '#c98bff', '#8df06a', '#ff8fd8']], ['star', 2, 0.4, 'flutter', ['#ffe27a']]] },
  // No coins: those on a floor are there to be picked up.
  tickets: { pieces: [['ticket', 7, 0.42, 'flutter', ['#8fe3d2', '#ffb9dc', '#f4ead2']]] },
  music: { pieces: [['note', 6, 0.46, 'drift', ['#ff8fd8', '#59d8ff', '#ffe27a']]] },
  photos: { pieces: [['camera', 1, 0.5, 'bounce', ['#aeb4be']], ['memo', 5, 0.4, 'flutter', ['#e6e8ee', '#c3c8d2']]], also: (recipes, { x, y, z }) => recipes.star(x, y + 0.4, z, '#f2fdff', 0.45, 0.14) },
  luggage: { pieces: [['button', 2, 0.3, 'bounce', ['#e9e0c8']], ['flask', 2, 0.42, 'bounce', ['#8fd6f5', '#ff9bd2']], ['spring', 1, 0.4, 'bounce', ['#d5dbe4']], ['chip', 8, 0.32, 'flutter', ['#59a8d8', '#f4ead2', '#e3b04a']]] },
  magic: { pieces: [['star', 5, 0.42, 'drift', ['#c9b8ff', '#fff6c0', '#a8e8ff']]], also: (recipes, { x, y, z }) => recipes.motes(x, y, z, 12, { color: '#cdbcff', spread: 0.6, rise: 1.8, life: 1 }) },
  fire: { pieces: [], also: (recipes, { x, y, z }) => { recipes.flames(x, y - 0.2, z, 7, { spread: 0.4, size: 0.3 }); recipes.embers(x, y, z, 10); recipes.mark(x, z, 0.8, '#3a322e', { life: 2.4 }); } },
});

/** Throw what `kind` is made of. `size` is how big it stood, `colors` its own, and `dirX`, `dirZ` the way of the blow. */
export function comeApart(recipes, kind, { x, y, z, size = 1, power = 1, dirX = 0, dirZ = 0, colors }) {
  const { air, rng } = recipes;
  for (const [i, name] of madeOf(kind).entries()) {
    const { pieces, also } = MATERIALS[name];
    const share = (i === 0 ? 1 : 0.6) * (0.7 + 0.35 * power);
    for (const [picture, count, wide, way, own] of pieces) {
      const { out, up, life, ...moves } = WAYS[way];
      const drawn = picture in GLYPHS ? { shape: SHAPES.glyph, glyph: GLYPHS[picture] } : { shape: SHAPES[picture] };
      const many = Math.max(1, Math.round(count * share));
      for (let n = 0; n < many; n += 1) {
        const turn = rng.float(0, TAU);
        const pace = out * rng.float(0.3, 1.1);
        air.add({
          x, y: y + rng.float(-0.4, 0.4) * size, z, ...drawn, ...(own ? lit(own[n % own.length], 1.05) : colors[n % colors.length]), glow: 0,
          size: (wide / 2) * rng.float(0.8, 1.2) * Math.min(1.35, size), ...moves, spin: (moves.spin ?? 0) * rng.float(-1, 1), turn: rng.float(0, TAU), hold: 0.75,
          vx: Math.sin(turn) * pace + dirX * 1.8, vz: Math.cos(turn) * pace + dirZ * 1.8, vy: rng.float(...up), life: rng.float(...life),
        });
      }
    }
    also?.(recipes, { x, y, z });
  }
}
