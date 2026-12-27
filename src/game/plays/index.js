// The segments that are a play of their own, by id. Each has `setUp(stage)`, what it keeps in
// `game.segment`; `step(stage, dt)`, which gives true once it is won, false once it is lost
// and null while it goes on; `gold(now, tuning, floor)`, what each contestant is owed however it
// ends; and `aim(now, contestant, { collision })`, where a bot would stand. One with a `struck(stage, id)` is told
// who was hit or used a skill. The clock is segments.js's: when it runs out, the play is lost.

import { delivery } from './delivery.js';
import { recital } from './recital.js';
import { rowsPlay } from './rows.js';
import { runnerPlay } from './runner.js';

export const PLAYS = Object.freeze({ delivery, rows: rowsPlay, runner: runnerPlay, recital });
