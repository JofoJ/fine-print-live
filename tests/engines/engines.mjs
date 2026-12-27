// The JavaScript engines there are to try here, and one bundle of the rules to run in them.
// Nothing is downloaded: Node always, and on a Mac the engine of Safari, as the ARM and the Intel program.

import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const JSC = '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc';
const ROSETTA = '/Library/Apple/usr/libexec/oah/libRosettaRuntime';

/** name -> [program, ...what goes before the script]. */
export const ENGINES = Object.freeze({
  node: [process.execPath],
  ...(existsSync(JSC) && { jsc: [JSC] }),
  ...(existsSync(JSC) && process.arch === 'arm64' && existsSync(ROSETTA) && { 'jsc on Intel': ['/usr/bin/arch', '-x86_64', JSC] }),
});

let bundled = null;
/** As the page has it: one minified script. */
export function bundle() {
  bundled ??= build({
    entryPoints: [join(import.meta.dirname, 'entry.js')],
    bundle: true, format: 'iife', target: ['es2022'], minify: true, write: false,
  }).then(({ outputFiles }) => outputFiles[0].text);
  return bundled;
}

function outputOf([program, ...args]) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args);
    const out = [];
    const errors = [];
    child.stdout.on('data', (data) => out.push(data));
    child.stderr.on('data', (data) => errors.push(data));
    child.on('error', reject);
    child.on('close', (code) => {
      const text = Buffer.concat(out).toString();
      if (code === 0) resolve(text);
      else reject(new Error(`${program} gave ${code}: ${`${Buffer.concat(errors)}${text}`.split('\n').map((line) => line.slice(-300)).join('\n').slice(-2000)}`));
    });
  });
}

/** What each job found, in one engine. `exact` puts the page for two's `Math` in place first. */
export async function runIn(engine, jobs, { exact = true } = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'engines-'));
  try {
    const file = join(folder, 'run.js');
    await writeFile(file, `globalThis.ENGINE_JOB=${JSON.stringify({ exact, jobs })};\n${await bundle()}`);
    const text = await outputOf([...ENGINES[engine], file]);
    return text.trim().split('\n').map((line) => JSON.parse(line));
  } finally {
    await rm(folder, { recursive: true });
  }
}

/** Where two lists written with spaces first differ, from 0, and in how many places, or null. */
export function firstApart(a, b) {
  const [mine, theirs] = [a.split(' '), b.split(' ')];
  const places = mine.flatMap((each, index) => (each === theirs[index] ? [] : [index]));
  if (mine.length !== theirs.length) places.push(Math.min(mine.length, theirs.length));
  return places.length ? { at: places[0], count: places.length, of: mine.length } : null;
}

/** Every run there is to play, as jobs: what the content has today decides how many. */
export async function planOf(seconds) {
  const [jobs] = await runIn('node', [{ kind: 'plan', seconds }]);
  return jobs;
}

/** Play jobs in each of the engines, so many programs at a time. Gives [{ job, results }], the results by engine. */
export async function playIn(engines, jobs, { exact = true, atOnce = 2, each = () => {} } = {}) {
  const played = jobs.map((job) => ({ job, results: {} }));
  const due = played.flatMap((run) => engines.map((engine) => [run, engine]));
  await Promise.all(Array.from({ length: atOnce }, async () => {
    for (let next = due.shift(); next; next = due.shift()) {
      const [run, engine] = next;
      [run.results[engine]] = await runIn(engine, [run.job], { exact });
      if (Object.keys(run.results).length === engines.length) each(run);
    }
  }));
  return played;
}
