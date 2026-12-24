// The Highlight Reel: contestants who are part of the way through a run, each with a place
// to show them off. `show` is what to press, for somebody who has never held the build.

import { CLASSES } from '../game/content/index.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { derive } from '../game/derive.js';
import { fullLook } from '../game/looks.js';
import { readySheet } from '../game/readyMade.js';
import { sheetAtLevel } from '../game/sheet.js';
import { FLOORS } from '../world/floors/index.js';

export const REEL_BUILDS = Object.freeze([
  {
    id: 'forecast', title: 'Weather Permitting', name: 'Marlow', race: 'human', look: { body: 1, color: 2, hat: 1 },
    cls: 'electrician', level: 14, stats: ['smarts', 'smarts', 'grit'],
    gear: ['arc_lance', 'targeting_visor', 'storm_mantle', 'grip_boots', 'rain_whistle', 'pocket_raincloud'],
    loadout: ['bolt_from_the_blue', 'static_cling', 'forked_lightning', 'plasma_lance'],
    items: { healing_potion: 3, rain_cloud: 3 }, belt: { restorative: 'healing_potion', gadget: 'rain_cloud' },
    floor: 2, startAt: 'boss', show: 'Rain on them with 5, then press 3. The wet ones pass it along.',
  },
  {
    id: 'blink', title: 'Already Behind You', name: 'Pip', race: 'bog_goblin', look: { body: 0, color: 4 },
    cls: 'courier', level: 13, stats: ['reflex', 'reflex', 'brawn'],
    gear: ['dull_dagger', 'headsman_monocle', 'gambeson', 'thunder_sandals', 'quicksilver_vial', 'probation_familiar'],
    loadout: ['blink_strike', 'terminal_velocity', 'wrong_dimension', 'fast_forward'],
    items: { vigor_tonic: 3, throwing_knife: 3 }, belt: { restorative: 'vigor_tonic', gadget: 'throwing_knife' },
    floor: 1, startAt: 'boss', show: 'Press 3, 1, 2, 1. You are behind them each time, and a kill makes 1 ready again.',
  },
  {
    id: 'one_take', title: 'One Take, No Notes', name: 'Bruise', race: 'gargoyle', look: { body: 2, color: 0 },
    cls: 'stunt_double', level: 15, stats: ['brawn', 'brawn', 'grit'],
    gear: ['warhammer_dented', 'gladiator_harness', 'ogre_helm', 'iron_greaves', 'troll_knuckle', 'borrowed_heart'],
    loadout: ['blood_price', 'open_vein', 'blood_oath', 'bonebreaker'],
    items: { recovery_gel: 2, force_field: 2 }, belt: { restorative: 'recovery_gel', gadget: 'force_field' },
    floor: 1, startAt: 'keeper', show: 'Press 3, 4, 2, 1. Each costs you Health, and the less you have, the harder you hit.',
  },
  {
    id: 'supernova', title: 'Indoor Fireworks', name: 'Cinder', race: 'human', look: { body: 0, color: 1, hat: 2 },
    cls: 'pyrotechnician', level: 18, stats: ['smarts', 'smarts', 'grit'],
    gear: ['mostly_fire_wand', 'salamander_faceplate', 'starweave_robe', 'haste_boots', 'ember_charm', 'pocket_star'],
    loadout: ['cinder_bolt', 'firestorm', 'short_fuse', 'small_supernova'],
    items: { focus_tonic: 3, dragon_sneeze: 3 }, belt: { restorative: 'focus_tonic', gadget: 'dragon_sneeze' },
    floor: 3, startAt: 'keeper', show: 'Walk right up, press 4 and roll away. There is one second of warning, for them.',
  },
  {
    id: 'riptide', title: 'No Lifeguard on Duty', name: 'Brine', race: 'gargoyle', look: { body: 1, color: 5 },
    cls: 'lifeguard', level: 17, stats: ['smarts', 'smarts', 'smarts', 'grit'],
    gear: ['tide_staff', 'second_halo', 'storm_mantle', 'grip_boots', 'static_keychain', 'medic_badge'],
    loadout: ['water_jet', 'compact_tidal_wave', 'undertow', 'lifeline'],
    items: { healing_mist: 3, pocket_storm: 3 }, belt: { restorative: 'healing_mist', gadget: 'pocket_storm' },
    floor: 3, startAt: 'entrance', show: 'In the next room, 3 puts everyone in one place. Then 5 for the thunder, and 2.',
  },
  {
    id: 'patient_zero', title: 'Please Do Not Touch', name: 'Fester', race: 'bog_goblin', look: { body: 1, color: 6 },
    cls: 'exterminator', level: 17, stats: ['smarts', 'smarts', 'grit'],
    gear: ['ooze_sprayer', 'targeting_visor', 'starweave_robe', 'loaner_boots', 'plague_censer', 'support_rock'],
    loadout: ['miasma', 'quagmire', 'plague_cloud', 'pestilence'],
    items: { healing_potion: 3, canned_quagmire: 2 }, belt: { restorative: 'healing_potion', gadget: 'canned_quagmire' },
    floor: 2, startAt: 'entrance', show: 'In the next room press 4 once and walk away. Press 3 if anybody follows.',
  },
  {
    id: 'the_door', title: 'Not on the List', name: 'Doorstop', race: 'gargoyle', look: { body: 2, color: 7 },
    cls: 'bouncer', level: 17, stats: ['grit', 'grit', 'brawn'],
    gear: ['swung_shield', 'ogre_helm', 'mirror_plate', 'iron_greaves', 'ring_strength', 'left_earbud'],
    loadout: ['halt_mortal', 'ward_of_warding', 'stonewall', 'indoor_earthquake'],
    items: { recovery_gel: 2, flashbang: 3 }, belt: { restorative: 'recovery_gel', gadget: 'flashbang' },
    floor: 3, startAt: 'boss', show: 'Press 2, let them hit you, then 1. They get all of it back at once.',
  },
  {
    id: 'encore', title: 'Louder Than the Exit', name: 'Riff', race: 'human', look: { body: 1, color: 3, hat: 3 },
    cls: 'roadie', level: 17, stats: ['smarts', 'smarts', 'grit'],
    gear: ['opinion_horn', 'repeating_hat', 'chainmail', 'spring_heels', 'left_earbud', 'probation_familiar'],
    loadout: ['sonic_spike', 'dissonance', 'crescendo', 'wall_of_sound'],
    items: { canned_applause: 3, shirt_cannon: 3 }, belt: { restorative: 'canned_applause', gadget: 'shirt_cannon' },
    floor: 2, startAt: 'keeper', show: 'Press 3 and wade in on the beat. One song in five is free.',
  },
  {
    id: 'nobody', title: 'Nobody, Yet', name: 'New Hire', race: 'human', look: { body: 0, color: 0 },
    cls: null, level: 1, stats: [], gear: [], loadout: null, items: null, belt: null,
    floor: 1, startAt: 'entrance', show: 'The whole show from the top, with nothing signed and nothing to lose.',
  },
]);

/** Every stat point of the level, dealt out round and round. */
function pointsOf(level, stats) {
  const points = {};
  if (stats.length > 0) for (let i = 0; i < (level - 1) * 3; i += 1) points[stats[i % stats.length]] = (points[stats[i % stats.length]] ?? 0) + 1;
  return points;
}

/** A build as `createSim` takes a contestant. */
export function reelContestant({ name, race, look, cls, level, stats, gear, loadout, items, belt }) {
  const sheet = {
    ...(stats.length > 0 && { points: pointsOf(level, stats) }),
    ...(loadout && { loadout }),
    ...(level > 1 && { trained: level > 14 ? 3 : 2, subscribers: 40 * level }),
    ...(items && { items }),
    ...(belt && { belt }),
  };
  return { name, race, look: fullLook(look), cls, level, gear, sheet };
}

/** What a build has on, for its model: { sheet, derived }. */
export function wearingOf(build) {
  const { race, cls, level, gear, sheet: choices } = reelContestant(build);
  const sheet = readySheet(sheetAtLevel({ race, cls, level, gear }), choices);
  return { sheet, derived: derive(sheet) };
}

export const classNameOf = ({ cls }) => (cls ? CLASSES[cls].name : 'Unsigned');

/** Every place there is to start: { floor, startAt, floorName, name }. A door goes by the name of who is behind it. */
export function reelPlaces() {
  return Object.values(FLOORS).flatMap(({ number, name, build }) => {
    const { rooms, startRoomId, keyRoomId, exitRoomId } = build({ seed: 'reel' });
    const bossOf = (id) => {
      const boss = rooms[id].monsters.map((kind) => LIVE_MONSTERS[kind]).find((monster) => monster?.boss);
      return boss?.bossName ?? boss?.name ?? rooms[id].name;
    };
    return [
      { startAt: 'entrance', name: rooms[startRoomId].name },
      { startAt: 'keeper', name: bossOf(keyRoomId) },
      { startAt: 'boss', name: bossOf(exitRoomId) },
    ].map((place) => ({ floor: number, floorName: name, ...place }));
  });
}
