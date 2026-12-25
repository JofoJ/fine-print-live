// The shops of Floors 4 to 6 and 9, in the shape of the copied ones. All sell the same
// goods, since those are the show's; gear is a floor's own, and shop.js adds the pieces
// that make a way of playing.

const GOODS = Object.freeze([
  'healing_potion', 'focus_tonic', 'gumption_elixir', 'vigor_tonic', 'smelling_salts', 'energy_drink', 'panacea', 'first_aid_kit',
  'fruit_basket', 'warding_chalk', 'decoy_hologram', 'war_banner', 'rain_cloud', 'summoning_circle', 'missing_page_4', 'mystery_nugget',
]);
const shop = (floor, gear) => ({ floor, items: [...GOODS], gear });

export const LIVE_SHOPS = {
  4: shop(4, ['well_read_blade', 'inkwell_wand', 'arc_lance', 'holo_crown', 'starweave_robe', 'grav_boots']),
  5: shop(5, ['comet_mallet', 'polite_raygun', 'gladiator_harness', 'salamander_faceplate', 'troll_knuckle']),
  6: shop(6, ['formal_lance', 'thirsty_heirloom', 'swung_shield', 'runner_up_laurel', 'prophecy_chip']),
  9: shop(9, ['formal_lance', 'thirsty_heirloom', 'swung_shield', 'runner_up_laurel', 'prophecy_chip']),
};
