// Run in every JavaScript engine there is at hand, from one bundle: see `tests/engines/engines.mjs`.
// `ENGINE_JOB` is { exact, jobs }, and what each job found is printed as one line of JSON.

import './prelude.js'; // First: a rule file may work a number out as it loads.
import { mathsJob } from './maths.js';
import { floorJobs, mashJobs, runJob } from './runs.js';

const JOBS = { maths: mathsJob, run: runJob, plan: ({ seconds }) => [...mashJobs(), ...floorJobs(seconds)] };
for (const { kind, ...options } of globalThis.ENGINE_JOB.jobs) {
  const text = JSON.stringify(JOBS[kind](options));
  if (typeof print === 'function') globalThis.print(text);
  else console.log(text);
}
