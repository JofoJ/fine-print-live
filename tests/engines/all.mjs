// Every monster, skill, class and floor in each engine there is here, and whether they agree on every tick:
// node tests/engines/all.mjs [seconds on a floor] [engine,engine] [programs at once]
// A few minutes on a quiet Mac. `tests/unit/engines.test.mjs` plays some of it with every run of the unit tests.

import { ENGINES, firstApart, planOf, playIn } from './engines.mjs';

const [seconds = '30', named = 'node,jsc', atOnce = '2'] = process.argv.slice(2);
const engines = named.split(',').filter((name) => name in ENGINES);
const [first, ...others] = engines;
const cast = new Set();
let apart = 0;
const jobs = await planOf(Number(seconds));
console.log(`${jobs.length} runs in ${engines.join(' and ')}`);
await playIn(engines, jobs, {
  atOnce: Number(atOnce),
  each({ job, results }) {
    for (const id of results[first].cast) cast.add(id);
    const found = others.map((name) => [name, firstApart(results[first].ticks, results[name].ticks), firstApart(results[first].whole, results[name].whole)])
      .filter(([, ticks, whole]) => ticks || whole);
    apart += found.length;
    const what = job.who ? `floor ${job.floor} ${job.startAt}: ${job.who.map(({ cls, race }) => `${cls}/${race}`).join(' + ')}` : `mash ${job.mash}`;
    console.log(found.length ? `APART ${JSON.stringify(found)}` : 'same', what, JSON.stringify(results[first].seen));
  },
});
console.log(`${apart} apart. ${cast.size} different skills were cast.`);
process.exitCode = apart ? 1 : 0;
