// The rule of the Other Host, the last boss of Floor 15. He has a crowd, a Wheel and, from half his Health on, the lights
// of the ship. `hosts` of his kind has the numbers. All there is of it is plain data on him, in `show`:
//   applause   from -most, all for him, to most, all for whoever fights him
//   his        the seconds the crowd is still his for, once it is all for him
//   heard      the seconds until it will clap or sigh again for the same thing, by what it was
//   wheel      { x, z, phase: 'rest' | 'slowing' | 'shown', left, from, to, at, angle, knocked }: `at` is what it is on
//              now, by its number among WHEEL, and `angle` how far round it has gone
//   dark       whether he has given the lights away, and `lights`, where the ones that are left are: the first is his
//   clock      the seconds since he did
//
// The crowd goes to the contestants for a combo, a roll through something and a star's note or turn stopped; and to him for
// a hit he or his land. In the light it counts twice, for whoever stands there. All for him, he is hurt by a third less, for
// a while. All for them, he cannot help it: he takes a bow, and `bows` of his kind says how open he is until he is up.
// Nobody has to know any of it to beat him.
//
// The Wheel is spun by one of his moves, and slows in plain sight. What it stops at happens to everybody in the room, him as
// well. A blow that reaches it as it slows knocks it on by one, once in a spin.
//
// Who is told of what: `applause` { applause, by, x, z }, `crowdHis`, `crowdYours`, `wheelSpun`, `wheelKnocked`, `wheelStopped` { prize }
// and `lightsGiven`.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { canReach, lastInSight } from './shapes.js';

/** What is on it, in order. Each happens to everybody. */
export const WHEEL = Object.freeze([
  Object.freeze({ id: 'refreshments', name: 'Refreshments', good: true }),
  Object.freeze({ id: 'custard', name: 'Custard', good: false }),
  Object.freeze({ id: 'more_feeling', name: 'Once More, With Feeling', good: true }),
  Object.freeze({ id: 'bucket', name: 'The Bucket', good: false }),
]);
export const WHEEL_RADIUS = 1.1;
export const LIGHT_RADIUS = 2.6;
const QUARTER = Math.PI / 2;
const TURNS = 2; // whole ones, before the one it stops in
/** What each does. Shares are of the Health of whoever it happens to. */
const REFRESHES = Object.freeze({ contestant: 0.12, monster: 0.02 });
const HYPED_SECONDS = 9;
const SOAKED_SECONDS = 10;
const CUSTARD = Object.freeze({
  id: 'custard', name: 'Custard', hits: 'all', heavy: false, hitPause: 0.03, shake: 0.15, shape: Object.freeze({ kind: 'circle', range: 0, radius: 1.7, delay: 1.15 }),
  effects: Object.freeze([Object.freeze({ kind: 'damage', type: 'blunt', power: 1, stat: 'smarts' }), Object.freeze({ kind: 'slow', seconds: 2.5 })]),
});
/** How the lights that are not his wander, round the middle of the stage: how far, how fast each way, and from where. */
const WANDERS = Object.freeze([Object.freeze({ far: 5, x: 0.41, z: 0.53, from: 0 }), Object.freeze({ far: 4.2, x: -0.37, z: 0.61, from: 2.4 })]);
/** Where the Wheel may be, from where he stands as they come in: behind him, and else a little to one side. */
const WHEEL_TURNS = Object.freeze([Math.PI, Math.PI - 0.6, Math.PI + 0.6, Math.PI / 2, -Math.PI / 2]);
const EPSILON = 1e-6;

const ruleOf = ({ kind }) => LIVE_MONSTERS[kind]?.hosts;
const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** What a new one of a kind keeps for this, or nothing for anybody else. */
export const showOf = ({ hosts }, { x, z }) => (hosts ? {
  show: { applause: 0, his: 0, heard: {}, dark: false, clock: 0, lights: [], wheel: { x, z, set: false, phase: 'rest', left: 0, from: 0, to: 0, at: 0, angle: 0, knocked: false } },
} : {});

function tell({ events }, name, { id, kind, roomId }, more) {
  events?.emit(name, { enemyId: id, kind, roomId, ...more });
}

/** The contestants who are in his room and standing. */
const present = ({ game, rooms }, { roomId }) => game.contestants.map(({ body }) => body)
  .filter((body) => body.alive && (roomId === null || rooms?.roomAt(body)?.id === roomId));

// ---- The crowd ----------------------------------------------------------------

/** Whether somebody stands in one of the lights that are left. */
export const isLit = ({ dark, lights }, body) => dark && lights.some((light) => gapBetween(light, body) <= LIGHT_RADIUS);

/** The crowd goes one way or the other. It does not for the same thing twice in a moment, nor while he takes his bow. */
function clap(ctx, host, by, why, body = null) {
  const { show } = host;
  const { most, his, again, bow } = ruleOf(host);
  if (!host.alive || host.held || !host.aggro || (show.heard[why] ?? 0) > 0 || host.queued?.move === bow) return;
  if (host.move === bow && ['windup', 'swing', 'recover'].includes(host.state)) return;
  show.heard[why] = again;
  const worth = by * (body && by > 0 && isLit(show, body) ? 2 : 1);
  const was = show.applause;
  show.applause = Math.max(-most, Math.min(most, was + worth));
  if (show.applause === was) return;
  tell(ctx, 'applause', host, { applause: show.applause, by: show.applause - was, why, x: body?.x ?? host.x, z: body?.z ?? host.z });
  if (show.applause === -most) {
    show.his = ruleOf(host).theirs;
    tell(ctx, 'crowdHis', host, { x: host.x, z: host.z, share: his });
  } else show.his = 0;
}

/** All for the contestants: he has to take a bow, but first he does what everybody came to see. */
function bowIfHeMust(ctx, host) {
  const { most, bow } = ruleOf(host);
  const { signature } = LIVE_MONSTERS[host.kind];
  if (host.show.applause < most || host.queued?.move === bow || host.queued?.move === signature) return;
  if (host.move === signature && ['windup', 'swing'].includes(host.state)) return;
  if (host.move === bow && host.state !== 'chase') return;
  Object.assign(host, { queued: { move: bow, wait: 0, near: false }, state: 'chase', stateTime: 0, telegraph: 0, attack: null, charge: null, sweep: null });
  host.show.applause = 0;
  tell(ctx, 'crowdYours', host, { x: host.x, z: host.z });
}

function stepCrowd(ctx, host, step) {
  const { show } = host;
  for (const why of Object.keys(show.heard)) show.heard[why] = Math.max(0, show.heard[why] - step);
  if (show.his > 0) {
    show.his = Math.max(0, show.his - step);
    if (show.his === 0) {
      show.applause = 0;
      tell(ctx, 'applause', host, { applause: 0, by: ruleOf(host).most, why: 'over', x: host.x, z: host.z });
    }
  }
  bowIfHeMust(ctx, host);
}

/** What a blow at him is multiplied by: less while the crowd is his. */
export const crowdFactor = (target) => (target.show?.his > 0 ? ruleOf(target).his : 1);

// ---- The Wheel ------------------------------------------------------------------

/** Where the Wheel stands: at the back of the stage, or as near to that as there is room. */
function setWheel({ ctx: { collision } }, host) {
  const { wheel } = ruleOf(host);
  const home = { x: host.homeX, z: host.homeZ };
  const spots = WHEEL_TURNS.map((turn) => lastInSight(collision, home, { x: home.x + Math.sin(turn) * wheel, z: home.z + Math.cos(turn) * wheel }))
    .filter((spot) => collision.isFree(spot.x, spot.z, WHEEL_RADIUS * 0.6) && canReach(collision, home, spot));
  const far = (spot) => gapBetween(spot, home);
  const best = spots.find((spot) => far(spot) > wheel * 0.95) ?? spots.reduce((most, spot) => (far(spot) > far(most) + EPSILON ? spot : most), home);
  Object.assign(host.show.wheel, { x: best.x, z: best.z, set: true });
}

/** Spin it. What it will stop at is settled now, and there to be seen as it slows. */
export function spin(den, host) {
  const { wheel } = host.show;
  const { slows } = ruleOf(host);
  const from = wheel.at * QUARTER;
  const to = from + (TURNS * WHEEL.length + den.rng.int(0, WHEEL.length - 1)) * QUARTER;
  Object.assign(wheel, { phase: 'slowing', left: slows, from, to, angle: from, knocked: false });
  tell(den.ctx, 'wheelSpun', host, { x: wheel.x, z: wheel.z, seconds: slows });
}

/** What it is on its way to stop at. */
export const comesTo = ({ to }) => Math.round(to / QUARTER) % WHEEL.length;
export const canKnock = ({ wheel }) => wheel.phase === 'slowing' && !wheel.knocked;

/** Somebody has knocked it on by one. */
export function knockOn(ctx, host, by) {
  const { show } = host;
  if (!canKnock(show)) return;
  Object.assign(show.wheel, { knocked: true, to: show.wheel.to + QUARTER });
  tell(ctx, 'wheelKnocked', host, { by: by?.id ?? null, x: show.wheel.x, z: show.wheel.z, prize: WHEEL[comesTo(show.wheel)].id });
}

/** What it has stopped at happens to everybody. */
function happen(ctx, host, prize) {
  const others = [...ctx.combat.targets.values()].filter((other) => other.alive && !other.held && !other.ebbed && other.side === host.side && (other.roomId ?? null) === host.roomId);
  const everybody = [...present(ctx, host), ...others];
  for (const body of everybody) {
    if (prize === 'refreshments') ctx.combat.heal(body, Math.round(body.maxHp * REFRESHES[body.side]));
    else if (prize === 'more_feeling') ctx.combat.applyStatus(body, 'hyped', HYPED_SECONDS, { source: host });
    else if (prize === 'bucket') ctx.combat.applyStatus(body, 'soaked', SOAKED_SECONDS, { source: host });
    else ctx.fields.spawnZone({ source: host, record: CUSTARD, x: body.x, z: body.z });
  }
}

function stepWheel(den, host, step) {
  const { wheel } = host.show;
  if (!wheel.set) setWheel(den, host);
  if (wheel.phase === 'rest') return;
  wheel.left = Math.max(0, wheel.left - step);
  if (wheel.phase === 'slowing') {
    const togo = wheel.left / ruleOf(host).slows;
    wheel.angle = wheel.to - (wheel.to - wheel.from) * togo * togo;
    wheel.at = Math.round(wheel.angle / QUARTER) % WHEEL.length;
  }
  if (wheel.left > EPSILON) return;
  if (wheel.phase === 'shown') {
    wheel.phase = 'rest';
    return;
  }
  const at = comesTo(wheel);
  Object.assign(wheel, { phase: 'shown', left: ruleOf(host).shown, at, angle: at * QUARTER, from: 0, to: 0 });
  tell(den.ctx, 'wheelStopped', host, { prize: WHEEL[at].id, name: WHEEL[at].name, x: wheel.x, z: wheel.z });
  happen(den.ctx, host, WHEEL[at].id);
}

// ---- The lights ------------------------------------------------------------------

/** He gives the lights of the ship away. What is left wanders, but for the one that is on him. */
export function giveLights(den, host) {
  const { show } = host;
  if (show.dark) return;
  show.dark = true;
  stepLights(host, 0);
  tell(den.ctx, 'lightsGiven', host, { x: host.x, z: host.z });
}

function stepLights(host, step) {
  const { show, homeX, homeZ } = host;
  if (!show.dark) return;
  show.clock += step;
  show.lights = [{ x: host.x, z: host.z }, ...WANDERS.slice(0, ruleOf(host).lights - 1).map(({ far, x, z, from }) => ({
    x: homeX + Math.sin(show.clock * x + from) * far, z: homeZ + Math.cos(show.clock * z + from) * far,
  }))];
}

// ---- One step ---------------------------------------------------------------------

export function stepShow(den, host, step) {
  stepWheel(den, host, step);
  stepLights(host, step);
  stepCrowd(den.ctx, host, step);
}

/** What the crowd hears of, for installTraits. */
export function hearShow({ ctx, enemies }) {
  const hostOf = () => [...enemies.values()].find(({ show, alive, held }) => show && alive && !held) ?? null;
  const isHere = (host, id) => {
    const other = enemies.get(id);
    return Boolean(other) && other.roomId === host.roomId;
  };
  const isContestant = (id) => ctx.game.contestants.some((each) => each.id === id);
  return {
    combo({ sourceId, targetId }) {
      const host = hostOf();
      if (host && isContestant(sourceId) && isHere(host, targetId)) clap(ctx, host, 1, 'combo', ctx.combat.byId(sourceId));
    },
    evaded({ id, sourceId }) {
      const host = hostOf();
      if (host && isHere(host, sourceId)) clap(ctx, host, 1, 'roll', ctx.combat.byId(id));
    },
    contestantHit({ id, sourceId, dot }) {
      const host = hostOf();
      if (host && !dot && isHere(host, sourceId)) clap(ctx, host, -1, 'hit', ctx.combat.byId(id));
    },
    bossBroken({ enemyId }) {
      const host = hostOf();
      if (host && enemyId !== host.id && isHere(host, enemyId)) clap(ctx, host, 2, 'star');
    },
    kill({ targetId, by }) {
      const host = hostOf();
      if (host && targetId !== host.id && isHere(host, targetId) && isContestant(by)) clap(ctx, host, 2, 'star', ctx.combat.byId(by));
    },
  };
}
