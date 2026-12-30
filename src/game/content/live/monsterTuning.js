// How hard the monsters are: the numbers to turn when a fight is too long, too short or too
// cruel. All are multipliers of what the content gives, and 1 leaves it as it is.
//
// FLOORS: `health` and `damage` are the ordinary monsters'; `boss` is for whatever has a
// Health bar at the top of the screen, mini-bosses among them.
// `helps` is for what one monster heals another by: about as much as that floor's Health is multiplied by.
// KINDS: Health alone, on top of the floor's. The main game's bosses last some twenty
// swings, which in real time is as many seconds: these make them last a minute or two.

import { deepFreeze } from '../../../core/freeze.js';

export const MONSTER_TUNING = deepFreeze({
  FLOORS: {
    1: { health: 1, damage: 1, helps: 3, boss: { health: 1, damage: 1 } },
    2: { health: 1.6, damage: 1, helps: 1.6, boss: { health: 1, damage: 1 } },
    3: { health: 2.2, damage: 1, helps: 2.2, boss: { health: 1, damage: 1 } },
    4: { health: 5, damage: 1.7, helps: 5, boss: { health: 1, damage: 1.8 } },
    5: { health: 6.4, damage: 1.9, helps: 6.4, boss: { health: 1, damage: 2 } },
    6: { health: 7.4, damage: 2.05, helps: 7.4, boss: { health: 1, damage: 2.15 } },
    7: { health: 8.4, damage: 2.2, helps: 8.4, boss: { health: 1, damage: 2.3 } },
    8: { health: 10.4, damage: 1.9, helps: 10.4, boss: { health: 1, damage: 2.25 } },
    9: { health: 11.4, damage: 2, helps: 11.4, boss: { health: 1, damage: 2.35 } },
    10: { health: 12.4, damage: 2.1, helps: 12.4, boss: { health: 1, damage: 2.45 } },
    11: { health: 14.4, damage: 2.4, helps: 14.4, boss: { health: 1, damage: 2 } },
    12: { health: 15.4, damage: 2.2, helps: 15.4, boss: { health: 1, damage: 2.05 } },
    13: { health: 16.4, damage: 2.15, helps: 16.4, boss: { health: 1, damage: 2.05 } },
    14: { health: 18.4, damage: 2.8, helps: 18.4, boss: { health: 1, damage: 2.1 } },
    15: { health: 18.4, damage: 2.5, helps: 18.4, boss: { health: 1, damage: 2 } },
  },
  KINDS: {
    intern: 3,
    poster: 3.8,
    reply_all: 9,
    shredder: 4.6,
    chair: 3.6,
    toner_wraith: 2.8,
    executive_assistant: 3,
    performance_review: 7,
    regional_manager: 9.5,
    suggestion_box: 4.8,
    fun_coordinator: 6.5,
    icebreaker: 5,
    auditor: 8,
    discrepancy: 3.5,
    courier: 5,
    perseverance: 5.5,
    sample_pusher: 4.5,
    hawker: 4.5,
    neon_sign: 2.4,
    pretzel: 1.5,
    slush: 2.3,
    fryer_sludge: 1.5,
    ticket_taker: 2.2,
    fried_thing: 1.8,
    prize_plush: 1.6,
    carousel_horse: 2,
    barker: 2.6,
    stilt_walker: 0.7,
    mall_cop: 3.6,
    combo_meal: 7.5,
    ride_operator: 6.5,
    ringmaster: 8.5,
    cabin_courier: 4,
    captains_portrait: 4.4,
    midway_courier: 3.8,
    grand_prize: 4.2,
    the_index: 11,
    head_librarian: 14,
    customs_officer: 13,
    autopilot: 13,
    crypt_tenant: 0.8, // It has it nearly twice.
    hedge_knight: 0.8,
    toll_troll: 13.5,
    chairdragon: 15,
    extended_warranty: 0.9, // It has it half as much again.
    factory_reset: 11.5, // There are three of them.
    out_of_order: 11.5,
    headliner: 11.5,
    kingpin: 16,
    breakaway: 0.7, // It is glass, and there are always more of it.
    pantomime_half: 0.75,
    trapdoor: 0.85,
    dress_rehearsal: 14.5,
    prop_master: 20,
    distressed_chair: 0.7, // There are always four of them.
    flat_packed: 0.85,
    the_surveyor: 15,
    the_undersigned: 21,
    limpet_choir: 0.7, // Four of them again.
    rehoused_hermit: 0.85, // It is armoured, and in a font.
    diving_oracle: 17,
    the_high_tide: 12, // She is out for a third of the fight or more, and gives up no more than a quarter of this in one tide.
    freeze_dried_dinner: 0.65, // There are six of them in the first room.
    life_support: 16,
    mission_control: 18,
    misfiled_turnip: 0.75, // They are planted in threes.
    next_in_line: 0.85, // There is always another one.
    second_in_possession: 24,
    the_receiver: 19,
    delayed_bulb: 0.75, // They are planted in threes.
    heavy_can: 0.8, // It is armoured, and two of them share a room.
    full_snapdragon: 0.8, // The leaves take a quarter of what is meant for these three.
    the_climber: 0.85,
    nodding_poppy: 0.85,
    head_gardener: 26,
    the_perennial: 12.5, // It has 2.05 times this, unless its beds are lit.
    loose_peppercorn: 0.75, // There are four of them, and each takes some off the rest.
    unattached_lid: 0.8, // Half of what is meant for it is turned.
    unset_jelly: 0.9,
    resident_mouse: 31, // He lies on the board for four seconds in twenty, if somebody knows how.
    second_helping: 15.5, // What gets up has a third of this again, and with every piece still there more than two.
    load_bearing_letter: 0.85, // It is in the way of whatever is meant for somebody else.
    the_warm_up: 38, // There are two of them, and one of them cannot be hit.
    rest_of_the_act: 38,
    the_other_host: 47,
  },
});

/** How much harder somebody with a balloon hits, and how many times as far they are thrown: noStrings.js. */
export const BALLOON = Object.freeze({ hits: 1.25, thrown: 2 });

/** The Health and damage multipliers of a kind, and that of what it heals others by. */
export function tuningOf(kind, floor, boss) {
  const { boss: forBoss, helps, ...ordinary } = MONSTER_TUNING.FLOORS[floor];
  const { health, damage } = boss ? forBoss : ordinary;
  return { health: health * (MONSTER_TUNING.KINDS[kind] ?? 1), damage, helps };
}
