// What a monster that is Live's own has in place of a record of the main game: the same
// shape as those of copied/monsters.js, written shorter. `stats` is brawn, reflex, grit,
// smarts and charm, in that order.

const STATS = Object.freeze(['brawn', 'reflex', 'grit', 'smarts', 'charm']);

export function monsterRecords(table) {
  return Object.fromEntries(Object.entries(table).map(([id, { stats, ...record }]) => [id, {
    id, ...record, stats: Object.fromEntries(STATS.map((stat, i) => [stat, stats[i]])), skills: [], pattern: [], drops: [], row: 'front',
  }]));
}
