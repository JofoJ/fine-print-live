// Names and texts Live shows in place of the copied ones, by table and id: a
// name that is too long for Live's screens, or a text about turns.

import { ITEMS } from '../copied/items.js';

const videoNames = Object.fromEntries(Object.values(ITEMS)
  .filter((item) => item.id.startsWith('video_'))
  .map((item) => [item.id, { name: item.name.replace('Training Video: ', 'Video: ') }]));

export const TEXT = {
  skills: {
    attack: { name: 'Fisticuffs' },
  },
  gear: {
    ring_everything: { name: 'Ring of Mild Everything' },
    left_earbud: { name: 'Left Earbud, Noise-Proof' },
    laminated_clover: { name: 'Laminated Four-Leaf Clover' },
  },
  items: videoNames,
  achievements: {
    first_chest: { name: 'Finders, Keepers, Audited' },
  },
  companions: {
    gary: { name: 'Gary, a sentient printer' },
  },
  perks: {
    drawn_to_light: { text: 'Dodging costs 2 less Stamina. Fire hurts more.' },
    lucky: { text: 'Dodging costs a little less Stamina. Past luck does not guarantee future limbs.' },
    barrel_man: { text: 'Dodging costs less Stamina. It hit the one of you that was not.' },
  },
};
