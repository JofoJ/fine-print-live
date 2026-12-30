// Names and texts Live shows in place of the copied ones, by table and id: a
// name that is too long for Live's screens, or a text about turns.

import { ITEMS } from '../copied/items.js';

const videoNames = Object.fromEntries(Object.values(ITEMS)
  .filter((item) => item.id.startsWith('video_'))
  .map((item) => [item.id, { name: item.name.replace('Training Video: ', 'Video: ') }]));

export const TEXT = {
  skills: {
    attack: { name: 'Fisticuffs' },
    small_supernova: { text: 'The finale. The best seats were warned that they are all the best seats.' },
  },
  gear: {
    ring_everything: { name: 'Ring of Mild Everything' },
    left_earbud: { name: 'Left Earbud, Noise-Proof' },
    laminated_clover: { name: 'Laminated Four-Leaf Clover' },
  },
  items: {
    ...videoNames,
    stim_injector: { text: 'One poke, and everything you were waiting on arrives much sooner.' },
    hourglass: { text: 'Your whole side waits less. The owner has not noticed yet.' },
    canned_quagmire: { text: 'A swamp in a tin. One enemy wades, and takes its time about it.' },
    gravity_marble: { text: 'Drags every enemy down and slows them there. Heavier than it has any right to be.' },
    kettle_corn: { text: 'Everything you were waiting on arrives sooner. Sweet, salty, and still popping on the way down.' },
  },
  achievements: {
    first_chest: { name: 'Finders, Keepers, Audited' },
  },
  companions: {
    gary: { name: 'Gary, a sentient printer' },
  },
  perks: {
    lucky: { text: 'Dodging costs a little less Stamina. Past luck does not guarantee future limbs.' },
    barrel_man: { text: 'Dodging costs less Stamina. It hit the one of you that was not.' },
  },
};
