// Live's half of the items: how each is used. An item with no entry here is not live,
// and neither drops nor is sold.
//
// `use` is where it goes: 'restorative' and 'gadget' on the belt, 'placed' lobbed into a
// room on hold, 'video' watched in a safe room. The first two are cast like a skill, and
// name `times` [windup, active, recovery], `shape`, `hits` and `rooted`. A hit stops one,
// as it stops any cast, and it is not used up. What it does is the copied record's.

const SELF = { kind: 'self' };
const FALLEN = { shape: { kind: 'circle', range: 0, radius: 2 }, hits: 'downed' };
const ALLIES = { shape: { kind: 'circle', range: 0, radius: 4 }, hits: 'allies' };

const restorative = (more = {}) => ({
  use: 'restorative', times: [0.6, 0, 0.1], shape: SELF, hits: 'self', rooted: true, ...more,
});
const gadget = (shape, more = {}) => ({ use: 'gadget', times: [0.2, 0, 0.2], shape, hits: 'foes', ...more });
const thrown = (speed, range, radius) => gadget({ kind: 'projectile', speed, range, radius, burst: 0 });
const lobbed = (range, radius, delay, more) => gadget({ kind: 'circle', range, radius, delay, lobbed: true }, more);
const blow = { hitPause: 0.05, shake: 0.25 };

export const LIVE_ITEMS = {
  // Restoratives.
  stale_bagel: restorative(),
  healing_potion: restorative(),
  energy_drink: restorative(),
  focus_tonic: restorative(),
  vigor_tonic: restorative(),
  gumption_elixir: restorative(),
  recovery_gel: restorative(),
  panacea: restorative(),
  fan_mail: restorative(),
  canned_applause: restorative(),
  stim_injector: restorative(),
  healing_mist: restorative(ALLIES),
  halftime_oranges: restorative(ALLIES),
  decon_mist: restorative(ALLIES),
  hourglass: restorative(ALLIES),
  smelling_salts: restorative(FALLEN),
  phoenix_feather: restorative(FALLEN),
  // From the Lido Deck and the Fairgrounds.
  mystery_nugget: restorative(),
  slushie: restorative(),
  funnel_cake: restorative(),
  lemonade: restorative(),
  kettle_corn: restorative(),
  first_aid_kit: restorative(FALLEN),

  // Gadgets.
  motivational_mug: gadget(SELF, { hits: 'self' }),
  force_field: gadget(ALLIES.shape, { hits: 'allies' }),
  throwing_knife: thrown(16, 8, 0.2),
  green_vial: thrown(11, 7, 0.25),
  hate_mail: thrown(13, 8, 0.25),
  canned_quagmire: thrown(11, 7, 0.25),
  stun_dart: thrown(18, 9, 0.15),
  rain_cloud: thrown(11, 7, 0.25),
  dragon_sneeze: gadget({ kind: 'cone', range: 5, arcHalf: Math.PI * 0.22 }, blow),
  pocket_storm: lobbed(5, 3.5, 0.4, blow),
  frag_grenade: lobbed(6, 2.5, 0.6, blow),
  shirt_cannon: gadget({ kind: 'cone', range: 6, arcHalf: Math.PI * 0.12 }, blow),
  flashbang: lobbed(5, 4, 0.3),
  gravity_marble: lobbed(6, 3.5, 0.3),
  travel_meteor: lobbed(7, 1.2, 0.9, { hitPause: 0.08, shake: 0.5 }),
  hole_punch: gadget({ kind: 'arc', range: 1.8, arcHalf: Math.PI * 0.2 }, blow),
  smoke_pellet: gadget(SELF, { hits: 'self' }),

  // Lobbed through the Curtain. placed.js runs them.
  explosive_rune: { use: 'placed' },
  stasis_plate: { use: 'placed' },
  bottled_puddle: { use: 'placed' },
  decoy_hologram: { use: 'placed' },
  warding_chalk: { use: 'placed' },
  summoning_circle: { use: 'placed' },
  fruit_basket: { use: 'placed' },
  war_banner: { use: 'placed' },

  video_localized_weather: { use: 'video' },
  video_phase_step: { use: 'video' },
};
