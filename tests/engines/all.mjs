// Every monster, skill, class and floor in each engine there is here, and whether they agree on every tick:
// node tests/engines/all.mjs [seconds on a floor] [engine,engine] [programs at once] [floor,floor] [own]
// With floors named it plays only those: each place to start, each of their monsters in the test room and each of
// their bosses alone, brought to half Health early, and says which of their attacks were never seen.
// `own` leaves each engine its own Math, to see that this finds what comes apart. A few minutes on a quiet Mac. `tests/unit/engines.test.mjs` plays some of it with every run of the unit tests.

import { LIVE_MONSTERS } from '../../src/game/content/live/monsters.js';
import { FLOORS } from '../../src/world/floors/index.js';
import { ENGINES, firstApart, planOf, playIn, runIn } from './engines.mjs';

const BOSS_SECONDS = 60; // Long enough for the slowest of a boss's moves to come round.
const [seconds = '30', named = 'node,jsc', atOnce = '2', floors = '', maths = 'exact'] = process.argv.slice(2);
const engines = named.split(',').filter((name) => name in ENGINES);
const [first, ...others] = engines;
const exact = maths !== 'own';
const only = floors.split(',').filter(Boolean).map(Number);
const kinds = [...new Set(only.flatMap((floor) => FLOORS[floor].build({ seed: 1 }).rooms.flatMap(({ monsters }) => monsters)))]
  .filter((kind) => LIVE_MONSTERS[kind]);

function foesJobs() {
  const isBoss = (kind) => Boolean(LIVE_MONSTERS[kind].boss);
  const rest = kinds.filter((kind) => !isBoss(kind));
  const groups = Array.from({ length: Math.ceil(rest.length / 4) }, (_, i) => rest.slice(i * 4, i * 4 + 4));
  return [...kinds.filter(isBoss).map((kind) => [kind]), ...groups]
    .flatMap((foes) => [{ foes, aloof: false }, { foes, aloof: true }])
    .map(({ foes, aloof }, mash) => ({ kind: 'run', seed: `foes ${foes}`, mash, foes, aloof, hurry: true, seconds: isBoss(foes[0]) ? BOSS_SECONDS : Number(seconds) }));
}

/** The first few places where two states differ. */
function differences(a, b, path = '', found = []) {
  if (found.length >= 8 || Object.is(a, b)) return found;
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) differences(a[key], b[key], `${path}.${key}`, found);
  } else found.push(`${path}: ${JSON.stringify(a)} | ${JSON.stringify(b)}`);
  return found;
}

/** The first tick two engines end differently, and in what. */
async function whereApart(job, other) {
  const both = async (options) => Promise.all([first, other].map(async (name) => (await runIn(name, [{ ...job, ...options }], { exact }))[0]));
  const [a, b] = await both({ wholeEvery: 1 });
  const tick = (firstApart(a.whole, b.whole)?.at ?? 0) + 1;
  const [mine, theirs] = await both({ textAt: tick });
  return { tick, fields: differences(JSON.parse(mine.text), JSON.parse(theirs.text)) };
}

const cast = new Set();
const moves = new Set();
const apart = [];
const all = await planOf(Number(seconds));
const jobs = only.length === 0 ? all
  : [...all.filter(({ floor }) => only.includes(floor)).map((job) => ({ ...job, hurry: true })), ...foesJobs()];
console.log(`${jobs.length} runs in ${engines.join(' and ')}`);
await playIn(engines, jobs, {
  exact,
  atOnce: Number(atOnce),
  each({ job, results }) {
    for (const id of results[first].cast) cast.add(id);
    for (const move of results[first].moves) moves.add(move);
    const found = others.map((name) => [name, firstApart(results[first].ticks, results[name].ticks), firstApart(results[first].whole, results[name].whole)])
      .filter(([, ticks, whole]) => ticks || whole);
    apart.push(...found.map(([name]) => [job, name]));
    const what = job.who ? `floor ${job.floor} ${job.startAt}: ${job.who.map(({ cls, race }) => `${cls}/${race}`).join(' + ')}` : `mash ${job.foes ?? job.mash}${job.aloof ? ' from afar' : ''}`;
    console.log(found.length ? `APART ${JSON.stringify(found)}` : 'same', what, JSON.stringify(results[first].seen));
  },
});
console.log(`${apart.length} apart. ${cast.size} different skills were cast.`);
if (only.length > 0) {
  const known = kinds.flatMap((kind) => Object.values(LIVE_MONSTERS[kind].moves).map(({ name }) => `${kind}: ${name}`));
  console.log(`${known.filter((move) => moves.has(move)).length} of ${known.length} attacks were seen. Not seen: ${known.filter((move) => !moves.has(move)).join(', ') || 'none'}`);
}
for (const [job, name] of apart) console.log(`${name}, ${JSON.stringify(job)}: ${JSON.stringify(await whereApart(job, name), null, 2)}`);
process.exitCode = apart.length ? 1 : 0;
