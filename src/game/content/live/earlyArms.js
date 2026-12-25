// The weapons that Floors 1 and 2 add to the main game's, so that a run is offered more
// than one way to swing before it is asked to like one: two to each of the kinds that
// only Live has, and a spear to start with. Records and attacks are as in gear.js.
//
// `ARMS` says where the common ones turn up. Each floor's are sorted by what they ask of
// whoever holds them, and `armsOf` in ../../arms.js deals them out for a run.

import { deepFreeze } from '../../../core/freeze.js';

const weapon = (id, name, rarity, floor, price, type, stats, text) => ({
  [id]: { id, name, text, kind: 'weapon', rarity, floor, price, attack: { type }, stats },
});

export const EARLY_WEAPONS = {
  ...weapon('distant_pike', 'Pike, Minimum Distance', 'common', 1, 30, 'sharp', { brawn: 1 },
    'Keeps everyone at the distance stated on the label. The label is at the far end.'),
  ...weapon('bell_flail', 'Flail, Fully Rotational', 'common', 1, 30, 'blunt', { grit: 1 },
    'Covers every direction equally. This includes the one you came in by.'),
  ...weapon('paired_fangs', 'Fangs, Sold as a Pair', 'common', 1, 30, 'sharp', { reflex: 1 },
    'Taken from one very surprised serpent. It would like you to know it is managing.'),
  ...weapon('loyal_disc', 'Disc, Bound to Return', 'common', 1, 30, 'shock', { reflex: 1 },
    'Always comes back to whoever threw it. It has not been asked how it feels about this.'),
  ...weapon('astral_leash', 'Leash, Astral, Extending', 'common', 1, 30, 'emotional', { charm: 1 },
    'Reaches three metres into any plane. Whatever is on the other end is now yours.'),
  ...weapon('seismic_maul', 'Maul, Locally Seismic', 'common', 1, 30, 'blunt', { brawn: 1 },
    'Registers on instruments in two kingdoms. One of them has sent an invoice.'),
  ...weapon('star_blunderbuss', 'Blunderbuss, Starlit', 'common', 1, 30, 'fire', { smarts: 1 },
    'Fires a small constellation. The astronomers have asked for it back, by name.'),

  ...weapon('fate_shears', 'Shears, Fate-Adjacent', 'uncommon', 2, 90, 'sharp', { reflex: 2 },
    'They cut the thread of destiny, to within a tolerance of several people.'),
  ...weapon('chained_orrery', 'Orrery on a Chain', 'uncommon', 2, 90, 'shock', { smarts: 1, grit: 1 },
    'A working model of the heavens. Several of the planets are load-bearing.'),
  ...weapon('temple_bell', 'Temple Bell, Handheld', 'uncommon', 2, 90, 'emotional', { brawn: 2 },
    'It tolls for whoever is standing nearest. You have been advised where to stand.'),
  ...weapon('loaded_geode', 'Geode, Pre-Loaded', 'uncommon', 2, 90, 'sharp', { smarts: 2 },
    'Fires its own interior. The interior grows back overnight, slightly offended.'),
  ...weapon('leashed_flare', 'Solar Flare on a Leash', 'rare', 2, 180, 'fire', { charm: 3 },
    'On loan from a star. The star believes it is getting this back.'),
  ...weapon('lent_halo', 'Halo, Previously Owned', 'rare', 2, 180, 'shock', { reflex: 3 },
    'Returns to whoever deserves it most. It has agreed to make an exception.'),
};

export const EARLY_ATTACKS = {
  distant_pike: { kind: 'spear', stat: 'brawn', power: 1.36 },
  bell_flail: { kind: 'flail', stat: 'brawn', power: 1.6 },
  paired_fangs: { kind: 'twin', stat: 'reflex', power: 0.9 },
  loyal_disc: { kind: 'thrown', stat: 'reflex', power: 0.74 },
  astral_leash: { kind: 'lash', stat: 'charm', power: 1.55 },
  seismic_maul: { kind: 'quake', stat: 'brawn', power: 1.6 },
  star_blunderbuss: { kind: 'scatter', stat: 'smarts', power: 1.38 },
  fate_shears: { kind: 'twin', stat: 'reflex', power: 0.95 },
  chained_orrery: { kind: 'flail', stat: 'smarts', power: 1.7 },
  temple_bell: { kind: 'quake', stat: 'brawn', power: 1.68 },
  loaded_geode: { kind: 'scatter', stat: 'smarts', power: 1.44 },
  leashed_flare: { kind: 'lash', stat: 'charm', power: 1.8 },
  lent_halo: { kind: 'thrown', stat: 'reflex', power: 0.9 },
};

/** The kinds, by what they ask: a quick hand, a strong one, or a clever head. Fists ask nothing. */
export const WEAPON_STYLES = deepFreeze({
  quick: ['blade', 'twin', 'spear', 'thrown'],
  strong: ['heavy', 'flail', 'quake'],
  clever: ['ranged', 'scatter', 'lash'],
});

/**
 * For Floor 1, one of each kind there is but for fists, by style: a run's rack, the choice
 * after its first room, its shop's stall and what its rooms drop are dealt from these. For
 * Floor 2, what the shop may have.
 */
export const ARMS = deepFreeze({
  1: {
    quick: ['dull_dagger', 'paired_fangs', 'distant_pike', 'loyal_disc'],
    strong: ['starter_club', 'bell_flail', 'seismic_maul'],
    clever: ['ooze_sprayer', 'star_blunderbuss', 'astral_leash'],
  },
  2: { shop: ['fate_shears', 'chained_orrery', 'temple_bell', 'loaded_geode', 'leashed_flare', 'lent_halo'] },
});
