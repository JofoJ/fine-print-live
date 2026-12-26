// The Highlight Reel: contestants who are part of the way through a run, each with a place
// to show them off. `show` is what to press, for somebody who has never held the build:
// an action in braces is the player's key for it.

import { CLASSES } from '../game/content/index.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { derive } from '../game/derive.js';
import { fullLook } from '../game/looks.js';
import { readySheet } from '../game/readyMade.js';
import { sheetAtLevel } from '../game/sheet.js';
import { FLOORS } from '../world/floors/index.js';
import { outlineOf } from '../world/floors/outline.js';

export const REEL_BUILDS = Object.freeze([
  {
    id: 'forecast', title: 'Weather Permitting', name: 'Marlow', race: 'human', look: { body: 1, color: 2, hat: 1 },
    cls: 'electrician', level: 19, stats: ['smarts', 'smarts', 'grit'],
    gear: ['arc_lance', 'targeting_visor', 'storm_mantle', 'grip_boots', 'rain_whistle', 'pocket_raincloud'],
    loadout: ['bolt_from_the_blue', 'static_cling', 'forked_lightning', 'plasma_lance'],
    spare: ['localized_weather', 'handheld_emp', 'jump_start', 'walk_it_off'],
    items: { healing_potion: 3, rain_cloud: 3 }, belt: { restorative: 'healing_potion', gadget: 'rain_cloud' },
    floor: 3, startAt: 'boss', show: 'Rain on them with {gadget}, then press {skill3}. The wet ones pass it along.',
  },
  {
    id: 'blink', title: 'Already Behind You', name: 'Pip', race: 'closet_skeleton', look: { body: 0, color: 4 },
    cls: 'courier', level: 22, stats: ['reflex', 'reflex', 'brawn'],
    gear: ['dull_dagger', 'headsman_monocle', 'gambeson', 'thunder_sandals', 'quicksilver_vial', 'probation_familiar'],
    loadout: ['blink_strike', 'terminal_velocity', 'wrong_dimension', 'fast_forward'],
    spare: ['phase_blades', 'everywhere_at_once', 'target_lock', 'walk_it_off'],
    items: { vigor_tonic: 3, throwing_knife: 3 }, belt: { restorative: 'vigor_tonic', gadget: 'throwing_knife' },
    floor: 4, startAt: 'keeper', show: 'Press {skill3}, {skill1}, {skill2}, {skill1}. You land behind them, and a kill makes {skill1} ready again.',
  },
  {
    id: 'one_take', title: 'One Take, No Notes', name: 'Bruise', race: 'gargoyle', look: { body: 2, color: 0 },
    cls: 'stunt_double', level: 36, stats: ['brawn', 'brawn', 'grit'],
    gear: ['comet_mallet', 'gladiator_harness', 'ogre_helm', 'iron_greaves', 'troll_knuckle', 'borrowed_heart'],
    loadout: ['blood_price', 'open_vein', 'blood_oath', 'bonebreaker'],
    spare: ['burn_with_me', 'hurt_us_both', 'scar_tissue', 'transfusion'],
    items: { recovery_gel: 2, force_field: 2 }, belt: { restorative: 'recovery_gel', gadget: 'force_field' },
    floor: 8, startAt: 'boss', show: 'Press {skill3}, {skill4}, {skill2}, {skill1}. Each costs you Health, and the less you have, the harder you hit.',
  },
  {
    id: 'supernova', title: 'Indoor Fireworks', name: 'Cinder', race: 'mothfolk', look: { body: 0, color: 1, hat: 2 },
    cls: 'pyrotechnician', level: 29, stats: ['smarts', 'smarts', 'grit'],
    gear: ['mostly_fire_wand', 'salamander_faceplate', 'starweave_robe', 'haste_boots', 'ember_charm', 'pocket_star'],
    loadout: ['cinder_bolt', 'firestorm', 'short_fuse', 'small_supernova'],
    spare: ['steam_vent', 'thunderclap', 'smokescreen', 'walk_it_off'],
    items: { focus_tonic: 3, dragon_sneeze: 3 }, belt: { restorative: 'focus_tonic', gadget: 'dragon_sneeze' },
    floor: 7, startAt: 'entrance', show: 'Walk right up, press {skill4} and roll away. There is one second of warning, for them.',
  },
  {
    id: 'riptide', title: 'No Lifeguard on Duty', name: 'Brine', race: 'potted_dryad', look: { body: 1, color: 5 },
    cls: 'lifeguard', level: 44, stats: ['smarts', 'smarts', 'smarts', 'grit'],
    gear: ['tide_staff', 'second_halo', 'storm_mantle', 'grip_boots', 'static_keychain', 'medic_badge'],
    loadout: ['water_jet', 'compact_tidal_wave', 'undertow', 'lifeline'],
    spare: ['damp_smite', 'slippery_when_cursed', 'wash_ashore', 'breath_of_life'],
    items: { healing_mist: 3, pocket_storm: 3 }, belt: { restorative: 'healing_mist', gadget: 'pocket_storm' },
    floor: 10, startAt: 'boss', show: 'She is wet already, so {gadget} is the thunder. {skill3} puts whoever she leaves in one place.',
  },
  {
    id: 'patient_zero', title: 'Please Do Not Touch', name: 'Fester', race: 'bog_goblin', look: { body: 1, color: 6 },
    cls: 'exterminator', level: 24, stats: ['smarts', 'smarts', 'grit'],
    gear: ['ooze_sprayer', 'targeting_visor', 'starweave_robe', 'loaner_boots', 'plague_censer', 'support_rock'],
    loadout: ['miasma', 'quagmire', 'plague_cloud', 'pestilence'],
    spare: ['undiluted_venom', 'bone_snare', 'wasting_curse', 'chitin_shell'],
    items: { healing_potion: 3, canned_quagmire: 2 }, belt: { restorative: 'healing_potion', gadget: 'canned_quagmire' },
    floor: 5, startAt: 'keeper', show: 'Press {skill4} once and walk away. Press {skill3} if anybody follows, then {swap} for the venom.',
  },
  {
    id: 'the_door', title: 'Not on the List', name: 'Doorstop', race: 'human', look: { body: 2, color: 7 },
    cls: 'bouncer', level: 20, stats: ['grit', 'grit', 'brawn'],
    gear: ['swung_shield', 'ogre_helm', 'mirror_plate', 'iron_greaves', 'ring_strength', 'left_earbud'],
    loadout: ['halt_mortal', 'ward_of_warding', 'stonewall', 'indoor_earthquake'],
    spare: ['shield_bash', 'brief_petrify', 'stand_there', 'walk_it_off'],
    items: { recovery_gel: 2, flashbang: 3 }, belt: { restorative: 'recovery_gel', gadget: 'flashbang' },
    floor: 4, startAt: 'entrance', show: 'In the next room press {skill2}, let them hit you, then {skill1}. They get it all back at once.',
  },
  {
    id: 'encore', title: 'Louder Than the Exit', name: 'Riff', race: 'animatronic', look: { body: 1, color: 3, hat: 3 },
    cls: 'roadie', level: 24, stats: ['smarts', 'smarts', 'grit'],
    gear: ['opinion_horn', 'repeating_hat', 'chainmail', 'spring_heels', 'left_earbud', 'probation_familiar'],
    loadout: ['sonic_spike', 'dissonance', 'crescendo', 'wall_of_sound'],
    spare: ['resonance', 'drop_the_bass', 'fanfare', 'healing_frequency'],
    items: { canned_applause: 3, shirt_cannon: 3 }, belt: { restorative: 'canned_applause', gadget: 'shirt_cannon' },
    floor: 5, startAt: 'boss', show: 'Press {skill3} and wade in on the beat. One song in five is free.',
  },
  {
    id: 'served', title: 'You Have Been Served', name: 'Hush', race: 'overdue_ghost', look: { body: 0, color: 2 },
    cls: 'process_server', level: 26, stats: ['reflex', 'reflex', 'brawn'],
    gear: ['thirsty_heirloom', 'headsman_monocle', 'gambeson', 'seven_loafers', 'next_week_clock', 'twin_moons'],
    loadout: ['marked_for_later', 'shoulder_tap', 'void_cloak', 'oblivion'],
    spare: ['sever', 'stab_then_stab', 'summons', 'walk_it_off'],
    items: { vigor_tonic: 3, throwing_knife: 3 }, belt: { restorative: 'vigor_tonic', gadget: 'throwing_knife' },
    floor: 6, startAt: 'keeper', show: 'Press {skill1} to put a date on them, {skill3} to vanish, and {skill4} to be there on the day.',
  },
  {
    id: 'verified', title: 'Paid Partnership', name: 'Lumen', race: 'stock_model', look: { body: 1, color: 1, hat: 1 },
    cls: 'influencer', level: 40, stats: ['charm', 'grit', 'grit'],
    gear: ['staff_awake', 'repeating_hat', 'woken_mountain', 'comet_spurs', 'spare_universe', 'resting_phoenix'],
    loadout: ['withering_glance', 'prismatic_surprise', 'mass_envy', 'fall_from_grace'],
    spare: ['scorching_remark', 'dazzle', 'bask', 'borrowed_glory'],
    items: { canned_applause: 3, shirt_cannon: 3 }, belt: { restorative: 'canned_applause', gadget: 'shirt_cannon' },
    floor: 9, startAt: 'boss', show: 'Press {skill3}, then {skill2}, then {skill4}. The Undersigned has never been spoken to like this.',
  },
  {
    id: 'moon_rig', title: 'Rated for One Moon', name: 'Ballast', race: 'mallrat', look: { body: 2, color: 4 },
    cls: 'forklift_operator', level: 48, stats: ['brawn', 'brawn', 'grit'],
    gear: ['chained_moon', 'load_bearing_halo', 'folded_mail', 'unannounced_boots', 'tethered_comet', 'devoted_lodestone'],
    loadout: ['servo_punch', 'gravity_shove', 'overclock', 'all_the_gravity'],
    spare: ['gravity_assist', 'tractor_beam', 'containment_foam', 'walk_it_off'],
    items: { recovery_gel: 3, force_field: 2 }, belt: { restorative: 'recovery_gel', gadget: 'force_field' },
    floor: 11, startAt: 'boss', show: 'Throw the switch so nothing has any weight, then {skill2} somebody into a wall.',
  },
  {
    id: 'still_here', title: 'Standing Room Only', name: 'Cones', race: 'gargoyle', look: { body: 1, color: 3 },
    cls: 'crossing_guard', level: 51, stats: ['grit', 'grit', 'brawn'],
    gear: ['swung_shield', 'load_bearing_halo', 'folded_mail', 'unannounced_boots', 'tethered_comet', 'devoted_lodestone'],
    loadout: ['repulsor_wave', 'personal_field', 'kinetic_rebuke', 'stasis_field'],
    spare: ['barrier_bash', 'attention_beacon', 'firm_redirect', 'walk_it_off'],
    items: { recovery_gel: 3, force_field: 2 }, belt: { restorative: 'recovery_gel', gadget: 'force_field' },
    floor: 12, startAt: 'entrance', show: 'Win a green, and stand on it when they come for it. {skill2} first, then {skill1}.',
  },
  {
    id: 'deadhead', title: 'Off With Its Heads', name: 'Trowel', race: 'potted_dryad', look: { body: 0, color: 2 },
    cls: 'barber', level: 54, stats: ['reflex', 'reflex', 'brawn'],
    gear: ['lightning_on_its_word', 'thin_air_helm', 'returned_jetpack', 'solid_moonlight', 'following_lantern', 'pound_of_luck'],
    loadout: ['lacerate', 'flurry', 'precise_incision', 'bloodlust'],
    spare: ['hamstring', 'dread_whisper', 'elective_bloodletting', 'walk_it_off'],
    items: { healing_potion: 3, throwing_knife: 3 }, belt: { restorative: 'healing_potion', gadget: 'throwing_knife' },
    floor: 13, startAt: 'keeper', show: 'Light a lamp and stay in what it lights. Press {skill4}, {skill1}, {skill2}, {skill3}.',
  },
  {
    id: 'too_many_cooks', title: 'Too Many Swords', name: 'Bain Marie', race: 'gargoyle', look: { body: 1, color: 1 },
    cls: 'line_cook', level: 59, stats: ['brawn', 'brawn', 'smarts'],
    gear: ['titan_hatpin', 'scale_crown', 'force_field_smock', 'oversized_boots', 'palm_dragon', 'giant_medal'],
    loadout: ['stoke', 'sear', 'wildfire', 'too_many_swords'],
    spare: ['thousand_cuts', 'small_flaming_sword', 'hearthfire', 'walk_it_off'],
    items: { healing_potion: 3, throwing_knife: 3 }, belt: { restorative: 'healing_potion', gadget: 'throwing_knife' },
    floor: 14, startAt: 'entrance', show: 'Somebody has to cook. Press {skill1}, {skill2}, {skill3}, and stand well back from {skill4}.',
  },
  {
    id: 'guest_host', title: 'Special Guest, Uninvited', name: 'Hoopla', race: 'off_brand_mascot', look: { body: 1, color: 2 },
    cls: 'rodeo_clown', level: 63, stats: ['reflex', 'reflex', 'charm'],
    gear: ['lightning_on_its_word', 'fine_print_lens', 'ogre_coat', 'pixie_slippers', 'stolen_hour', 'following_lantern'],
    loadout: ['over_here', 'several_of_me', 'phantom_pie', 'grand_illusion'],
    spare: ['conjure_puddle', 'hex_of_tripping', 'switcheroo', 'walk_it_off'],
    items: { healing_potion: 3, throwing_knife: 3 }, belt: { restorative: 'healing_potion', gadget: 'throwing_knife' },
    floor: 15, startAt: 'boss', show: 'It is their stage. Press {skill2}, then {skill1}, and let them clap for the wrong one.',
  },
  {
    id: 'unsigned', title: 'No Class at All', name: 'Several', race: 'trenchcoat_bees', look: { body: 1, color: 3 },
    cls: null, level: 10, stats: ['brawn', 'reflex', 'grit'],
    gear: ['dull_dagger', 'gambeson', 'loaner_boots', 'ring_strength'],
    loadout: ['cheap_shot', 'cleave_allegedly', 'gravity_assist', 'walk_it_off'],
    spare: ['two_for_one', 'sudden_floor', 'shield_bash', 'second_wind'],
    items: { healing_potion: 3, throwing_knife: 3 }, belt: { restorative: 'healing_potion', gadget: 'throwing_knife' },
    floor: 2, startAt: 'entrance', show: 'Two bars of skills and nobody signed. Press {swap} to change bars mid-fight.',
  },
  {
    id: 'nobody', title: 'Nobody, Yet', name: 'New Hire', race: 'human', look: { body: 0, color: 0 },
    cls: null, level: 1, stats: [], gear: [], loadout: null, items: null, belt: null,
    floor: 1, startAt: 'entrance', show: 'The whole show from the top, with nothing signed and nothing to lose.',
  },
]);

/** Every stat point of the level, dealt out round and round. */
export function statPoints(level, stats) {
  const points = {};
  if (stats.length > 0) for (let i = 0; i < (level - 1) * 3; i += 1) points[stats[i % stats.length]] = (points[stats[i % stats.length]] ?? 0) + 1;
  return points;
}

/** A build as `createSim` takes a contestant. */
export function reelContestant({ name, race, look, cls, level, stats, gear, loadout, spare, items, belt }) {
  const sheet = {
    ...(stats.length > 0 && { points: statPoints(level, stats) }),
    ...(loadout && { loadout }),
    ...(spare && { spare }),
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

/** Every place there is to start: { floor, startAt, floorName, name }, and what the keeper is there as, its `kind`. A door goes by the name of who is behind it. */
export function reelPlaces() {
  return Object.values(FLOORS).flatMap((floor) => {
    const { number, name } = floor;
    const { rooms, startRoomId, keyRoomId, exitRoomId } = outlineOf(floor);
    const bossOf = (id) => {
      const boss = rooms[id].monsters.map((kind) => LIVE_MONSTERS[kind]).find((monster) => monster?.boss);
      return boss?.bossName ?? boss?.name ?? rooms[id].name;
    };
    return [
      { startAt: 'entrance', name: rooms[startRoomId].name },
      { startAt: 'keeper', kind: keyRoomId === null ? 'Leads a gang' : 'Has the key', name: bossOf(keyRoomId ?? rooms.find(({ role }) => role === 'home').id) },
      { startAt: 'boss', name: bossOf(exitRoomId) },
    ].map((place) => ({ floor: number, floorName: name, ...place }));
  });
}
