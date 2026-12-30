// The shops from Floor 4 on, in the shape of the copied ones. All of them sell the same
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
  7: shop(7, ['chained_moon', 'quiet_thunder', 'gladiator_harness', 'holo_crown', 'starweave_robe']),
  8: shop(8, ['last_word', 'folding_sunrise', 'holo_crown', 'gladiator_harness', 'swung_shield']),
  9: shop(9, ['moon_hammer', 'staff_awake', 'formal_lance', 'thirsty_heirloom', 'prophecy_chip']),
  10: shop(10, ['overdue_comeuppance', 'lightning_on_its_word', 'folding_sunrise', 'formal_lance', 'gladiator_harness']),
  11: shop(11, ['eleven_pound_grudge', 'full_weight_rumor', 'lightning_on_its_word', 'overdue_comeuppance', 'prophecy_chip']),
  12: shop(12, ['beaming_crook', 'last_word', 'moon_hammer', 'swung_shield', 'starweave_robe']),
  13: shop(13, ['last_word', 'folding_sunrise', 'overdue_comeuppance', 'gladiator_harness', 'prophecy_chip']),
  14: shop(14, ['moon_hammer', 'eleven_pound_grudge', 'full_weight_rumor', 'swung_shield', 'starweave_robe']),
  15: shop(15, ['beaming_crook', 'last_word', 'comet_mallet', 'holo_crown', 'gladiator_harness']),
};
