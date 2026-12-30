// What to call the keys on the screen: those of the controller while it is what is being
// played with, and in a season those under the right hand, beside J for the attack.

const PAD_NAMES = Object.freeze({ skills: ['LB', 'RB', 'LT', 'RT'], restorative: 'X', interact: 'Y', encore: 'Y' });

export function keyNames({ pad = false, season = false } = {}) {
  if (pad) return { ...PAD_NAMES, gadget: season ? '\u2191' : 'R3' };
  return { skills: season ? ['K', 'L', 'U', 'I'] : ['1', '2', '3', '4'], restorative: 'Q', gadget: season ? 'O' : '5', interact: 'E', encore: 'R' };
}
