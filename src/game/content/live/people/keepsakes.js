// What only one person can give: gear that pays for a favour, or for coming back. No crate,
// Parcel, shop or monster has any of it. It leaves the floor with whoever wears it, so it
// belongs to the show's world and not to the floor.

const keepsake = (id, name, text, floor, rarity, rest) => ({
  id, name, text, kind: 'trinket', rarity, floor, price: null, exclusive: true, keepsake: true, ...rest,
});

export const KEEPSAKES = Object.fromEntries([
  keepsake('prior_approval', 'Seal of Prior Approval', 'Whatever it is, it has already been agreed to. Merchants find this hard to argue with.',
    1, 'uncommon', { perk: 'haggler', stats: { charm: 2 } }),
  keepsake('last_lantern', 'Lantern, Last One Out', 'Carried by whoever leaves a place last. It has never been needed twice by the same person.',
    1, 'uncommon', { stats: { grit: 2 }, hp: 12 }),
  keepsake('loyal_swan', 'Swan, Loyal, Folded', 'Enchanted, and only by being made with care. The show was unable to find a cheaper method.',
    2, 'rare', { perk: 'first_aid', stats: { charm: 1, grit: 1 } }),
  keepsake('bottled_note', 'Bell-Note, Bottled', 'One note, caught on a clear day. Shake it, and you are already leaving.',
    3, 'rare', { perk: 'lucky', stats: { reflex: 2 } }),
  keepsake('bridge_stone', 'Keystone, Retired', 'It held a bridge up for six hundred years. You will be no trouble.',
    6, 'rare', { stats: { grit: 4 }, hp: 40 }),
  keepsake('gate_oath', 'Oath, Kept', 'Eleven words long, and all of them were read.',
    9, 'epic', { stats: { brawn: 3, grit: 3 }, hp: 60 }),
  keepsake('painted_key', 'Key to a Painted Door', 'It fits one door, which was painted on a wall. The door has been opened from the other side.',
    8, 'epic', { stats: { charm: 3, reflex: 3 }, hp: 40 }),
  keepsake('passed_flame', 'Flame, Passed On', 'Lit from the one before it, every time, since the first. Nobody has ever found out what the first was lit for.',
    10, 'epic', { stats: { smarts: 4, charm: 3 }, hp: 60 }),
  keepsake('decided_seed', 'Seed, Mind Made Up', 'Planted where there was no up, it picked one. It has not changed its mind since, and would rather you did not either.',
    11, 'epic', { stats: { grit: 4, reflex: 4 }, hp: 60 }),
  keepsake('kept_place', 'Place, Kept for You', 'A bowl, a spoon, and a chair that nobody else is given. It is laid whether you come or not.',
    12, 'epic', { stats: { charm: 5, grit: 4 }, hp: 60 }),
  keepsake('green_thumb', 'Thumb, Green, Honorary', 'Awarded, and not grown, or so it is thought. Things lean toward it a little when you put it down.',
    13, 'epic', { stats: { smarts: 5, grit: 5 }, hp: 60 }),
  keepsake('justified_pride', 'Pride, Justified', 'Held a little high, and quite right too. It has been handed down so often that nobody recalls what it was for.',
    14, 'epic', { stats: { charm: 6, brawn: 5 }, hp: 60 }),
  keepsake('footnote', 'Footnote, Load-Bearing', 'Take it out, and the whole page comes down. Nobody has read it, which is how it has lasted.',
    15, 'epic', { stats: { smarts: 6, grit: 6 }, hp: 60 }),
].map((gear) => [gear.id, gear]));
