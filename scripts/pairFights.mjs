// How long every ordered pair of classes takes to beat the same four of Floor 9's monsters, with the
// bot at the keys, to find any pair that is far slower or far quicker than the rest.
//
//   node scripts/pairFights.mjs [--jobs 4] [--part 1/6] [--only cls+second,...] [--seeds 1]
//                               [--level 55] [--seconds 120] [--out file.jsonl]
//
// `--jobs` runs that many fights side by side. `--part 2/6` is the second sixth, for running them on
// several days or machines; each is a fair sample of the pairs. With `--out`, fights go into the file as
// they end, those that are already there are not fought again, and the list at the end is of all the
// file holds: so parts may share one file, one after another, and a run that is stopped goes on.
// A file is for one build at one set of options. The bot plays one class as well as another and no
// pair as well as a person would, so read it as one pair against the rest.

import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';

import { RNG } from '../src/core/rng.js';
import { CLASSES } from '../src/game/content/index.js';
import { createSim } from '../src/game/sim.js';
import { PAIR_CLASSES, PAIR_PLACES, pairContestant } from '../src/shell/pairBuilds.js';

const { foes: FOES } = PAIR_PLACES.find(({ id }) => id === 'four');
const TICKS = 60;

/** One fight, to the last monster, to the contestant's end, or to `seconds`. */
export function fight({ cls, second, seed = 1, level = 55, seconds = 120 }) {
  const sim = createSim({ seed: `pair ${seed}`, fixture: true, sandbox: false, ai: true, foes: [...FOES], contestant: pairContestant({ cls, second, level }) });
  const me = sim.game.local();
  const monsters = [...sim.floor.enemies.enemies.values()];
  let signs = 0;
  let signed = 0;
  let damage = 0;
  sim.game.events.on('countersigned', (event) => { signs += 1; signed += event.damage; });
  sim.game.events.on('hit', (event) => { if (event.sourceId === me.id) damage += event.damage; });
  let ticks = 0;
  while (ticks < seconds * TICKS && me.body.alive && monsters.some(({ alive }) => alive)) {
    sim.game.step();
    ticks += 1;
  }
  const won = !monsters.some(({ alive }) => alive);
  return {
    cls, second, seed, end: won ? 'won' : me.body.alive ? 'time' : 'lost', time: ticks / TICKS,
    health: Math.max(0, me.body.hp / me.body.maxHp), signs, share: damage > 0 ? signed / damage : 0,
  };
}

const nameOf = ({ cls, second, seed }) => `${cls}+${second}#${seed}`;
const middle = (values) => [...values].sort((a, b) => a - b)[values.length >> 1];
const percent = (value) => `${Math.round(value * 100)}%`;

/** Every ordered pair, always in the same mixed order, so that a part of them is a fair sample. */
export function allPairs() {
  const pairs = PAIR_CLASSES.flatMap((cls) => PAIR_CLASSES.filter((second) => second !== cls).map((second) => ({ cls, second })));
  return new RNG('pair fights').shuffle(pairs);
}

/** What there is to say of a list of fights: a pair's time is the middle one of its seeds, and it is far off at half or twice the middle of all. */
export function summary(fights) {
  const pairs = Map.groupBy(fights, ({ cls, second }) => `${cls}+${second}`);
  const rows = [...pairs.values()].map((each) => ({
    ...each[0], time: middle(each.map(({ time }) => time)), unwon: each.filter(({ end }) => end !== 'won').length, of: each.length,
  }));
  const usual = middle(rows.filter(({ unwon }) => unwon === 0).map(({ time }) => time));
  return {
    usual, pairs: rows.length,
    quick: rows.filter(({ time, unwon }) => unwon === 0 && time < usual / 2).sort((a, b) => a.time - b.time),
    slow: rows.filter(({ time, unwon }) => unwon === 0 && time > usual * 2).sort((a, b) => b.time - a.time),
    unwon: rows.filter(({ unwon }) => unwon > 0),
    byClass: PAIR_CLASSES.map((id) => ({ id, times: rows.filter(({ cls, second }) => cls === id || second === id).map(({ time }) => time) }))
      .filter(({ times }) => times.length).map(({ id, times }) => ({ id, time: middle(times) })).sort((a, b) => a.time - b.time),
    share: middle(fights.map(({ share }) => share)),
  };
}

function print(fights) {
  const { usual, pairs, quick, slow, unwon, byClass, share } = summary(fights);
  const line = ({ cls, second, time }) => `  ${`${CLASSES[cls].name} and ${CLASSES[second].name}`.padEnd(40)} ${time.toFixed(1).padStart(6)} s  ${percent(time / usual).padStart(5)} of the middle`;
  console.log(`\n${pairs} pairs. The middle one takes ${usual?.toFixed(1)} s. Countersigned is ${percent(share)} of the damage of the middle fight.`);
  for (const [title, rows] of [['Under half the middle', quick], ['Over twice the middle', slow]]) {
    console.log(`\n${title}: ${rows.length}`);
    rows.forEach((row) => console.log(line(row)));
  }
  console.log(`\nNot won: ${unwon.length}`);
  unwon.forEach((row) => console.log(`${line(row)}  ${row.unwon} of ${row.of} ${row.end === 'time' ? 'ran out of time' : 'lost'}`));
  console.log('\nEach class, in the middle of its pairs:');
  byClass.forEach(({ id, time }) => console.log(`  ${CLASSES[id].name.padEnd(20)} ${time.toFixed(1).padStart(6)} s`));
}

function readOptions() {
  const { values } = parseArgs({ options: {
    jobs: { type: 'string', default: String(Math.max(1, Math.floor(availableParallelism() / 2))) },
    part: { type: 'string', default: '1/1' }, only: { type: 'string' }, seeds: { type: 'string', default: '1' },
    level: { type: 'string', default: '55' }, seconds: { type: 'string', default: '120' }, out: { type: 'string' },
  } });
  const whole = (name) => {
    const value = Number(values[name]);
    if (!Number.isInteger(value) || value < 1) throw new Error(`--${name} takes a whole number from 1`);
    return value;
  };
  const [part, parts] = values.part.split('/').map(Number);
  if (!(Number.isInteger(part) && Number.isInteger(parts) && part >= 1 && part <= parts)) throw new Error('--part is like 2/6');
  const only = values.only?.split(',').map((pair) => {
    const [cls, second] = pair.split('+');
    if (cls === second || !PAIR_CLASSES.includes(cls) || !PAIR_CLASSES.includes(second)) throw new Error(`No such pair: ${pair}`);
    return { cls, second };
  });
  return { jobs: whole('jobs'), seeds: whole('seeds'), level: whole('level'), seconds: whole('seconds'), part, parts, only, out: values.out };
}

async function main() {
  const { jobs, seeds, level, seconds, part, parts, only, out } = readOptions();
  const fights = out && existsSync(out) ? readFileSync(out, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)) : [];
  const done = new Set(fights.map(nameOf));
  const queue = (only ?? allPairs()).filter((_, i) => i % parts === part - 1)
    .flatMap((pair) => Array.from({ length: seeds }, (_, i) => ({ ...pair, seed: i + 1, level, seconds })))
    .filter((each) => !done.has(nameOf(each)));
  const total = queue.length;
  console.log(`${total} fights to run, ${Math.min(jobs, total)} side by side${done.size ? `, and ${done.size} from ${out}` : ''}.`);
  const began = performance.now();
  let ended = 0;
  await Promise.all(Array.from({ length: Math.min(jobs, total) }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url));
    const next = () => {
      if (queue.length) worker.postMessage(queue.shift());
      else worker.terminate().then(resolve);
    };
    worker.on('error', reject);
    worker.on('message', (result) => {
      fights.push(result);
      if (out) appendFileSync(out, `${JSON.stringify(result)}\n`);
      ended += 1;
      if (ended % 24 === 0) console.log(`  ${ended} of ${total}, ${Math.round((performance.now() - began) / 1000)} s`);
      next();
    });
    next();
  })));
  console.log(`Done in ${((performance.now() - began) / 1000).toFixed(1)} s.`);
  if (fights.length) print(fights);
}

if (!isMainThread) parentPort.on('message', (job) => parentPort.postMessage(fight(job)));
else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
