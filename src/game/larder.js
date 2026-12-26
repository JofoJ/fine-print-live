// What the monsters of Floor 14 do besides their moves, as content/live/monsters.js lists it: `drawn`, `sentOn`,
// `sets`, `deflects` and `crumbles`. Each is data there and one rule here, and what a monster keeps for it is plain
// data on the monster. The pie has a file of its own, helpings.js, and who runs from the Cook is in cook.js.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { hasStatus } from './statuses.js';

/** How near its middle a blow has to come from to be from no side at all, as a share of its radius. */
const ON_TOP = 0.6;
/** Seconds that a lid which is knocked aside by a heavy blow stays so, and those it is staggered. */
const ASIDE = Object.freeze({ seconds: 1.2, stagger: 0.45 });

const liveOf = ({ kind }) => LIVE_MONSTERS[kind];
const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearestTo = (point, things) => things.reduce((best, thing) => (best && gapBetween(best, point) <= gapBetween(thing, point) ? best : thing), null);
const roomMates = ({ enemies }, enemy) => [...enemies.values()].filter((other) => other !== enemy && other.alive && !other.held && other.roomId === enemy.roomId);

/** What a new one of a kind keeps for its traits: `setFor`, the seconds a jelly is set for, and `crumbs`, how many pieces have come off. */
export const larderOf = ({ sets, crumbles }) => ({ ...(sets && { setFor: 0 }), ...(crumbles && { crumbs: 0 }) });

// ---- The Moth ----------------------------------------------------------------

/** Those of its foes that a moth would sooner go for: whoever is burning, if anybody is. */
export function brightest(enemy, contestants) {
  if (!liveOf(enemy)?.drawn) return contestants;
  const alight = contestants.filter(({ body }) => !body.dead && hasStatus(body, 'burning'));
  return alight.length > 0 ? alight : contestants;
}

const burns = ({ effects }) => effects.some(({ kind, type }) => kind === 'damage' && type === 'fire');

/** What a moth goes to, { x, z }: its foe, if that is burning, or else the nearest thing in its room that is, or null. */
export function lightFor(den, enemy, target) {
  if (hasStatus(target, 'burning')) return target;
  const { fields } = den.ctx;
  const inRoom = (spot) => enemy.roomId === null || den.ctx.rooms?.roomAt(spot)?.id === enemy.roomId;
  return nearestTo(enemy, [
    ...roomMates(den, enemy).filter((other) => hasStatus(other, 'burning')),
    ...fields.zones.filter((zone) => zone.duration > 0 && !zone.harmless && burns(zone) && inRoom(zone)),
  ]);
}

// ---- The Peppercorns -----------------------------------------------------------

/** One that a contestant has beaten is knocked on the way the blow went, and goes off among whoever it meets there. */
export function sendOn(ctx, enemy, by) {
  const { sentOn, moves } = liveOf(enemy);
  const striker = ctx.combat.byId(by);
  if (!striker || striker.side === enemy.side || enemy.spent) return;
  const gap = gapBetween(striker, enemy);
  const [dirX, dirZ] = gap > 1e-6 ? [(enemy.x - striker.x) / gap, (enemy.z - striker.z) / gap] : [Math.sin(striker.facing), Math.cos(striker.facing)];
  const { share, ...shape } = sentOn;
  const own = moves.find(({ spent }) => spent);
  ctx.fields.spawnProjectile({
    source: { id: striker.id, side: striker.side },
    record: {
      ...own, shape: { kind: 'projectile', ...shape },
      effects: [{ kind: 'damage', type: 'blunt', amount: Math.round(enemy.maxHp * share), flat: true }, { kind: 'knockback', force: 5 }],
    },
    x: enemy.x, z: enemy.z, dirX, dirZ,
  });
  ctx.events?.emit('sentOn', { enemyId: enemy.id, kind: enemy.kind, by, x: enemy.x, z: enemy.z, dirX, dirZ });
}

// ---- The Lid -------------------------------------------------------------------

/** Whether a lid is up: it has somebody to stand before, and is neither stunned, knocked aside nor picking itself up. */
export function isUp(den, enemy) {
  return !hasStatus(enemy, 'stunned') && !(enemy.stagger > 0) && !(enemy.guardBrokenTimer > 0)
    && !['swing', 'recover', 'stagger'].includes(enemy.state) && roomMates(den, enemy).length > 0;
}

/** What it does about a hit on its way in, for combat.js: from in front it is turned, whatever it is. A heavy swing knocks it aside. */
export function turnAside(den, enemy, { x, z, heavy, bypassGuard }) {
  if (!isUp(den, enemy)) return null;
  const { half } = liveOf(enemy).deflects;
  const [dx, dz] = [x - enemy.x, z - enemy.z];
  const gap = Math.hypot(dx, dz);
  if (gap < enemy.radius * ON_TOP) return null;
  if ((dx * Math.sin(enemy.facing) + dz * Math.cos(enemy.facing)) / gap < Math.cos(half)) return null;
  if (!heavy || bypassGuard) return { blocked: true };
  Object.assign(enemy, { guardBrokenTimer: ASIDE.seconds, stagger: Math.max(enemy.stagger, ASIDE.stagger), state: 'stagger', stateTime: 0 });
  den.ctx.events?.emit('guardBroken', { enemyId: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z });
  return { guardBroken: true };
}

// ---- One step --------------------------------------------------------------------

/** A jelly that something has chilled, or soaked, sets: a blunt blow breaks it then, and nothing else does it more. */
function stepSetting({ ctx }, enemy, { sets, weak, resist }, step) {
  const was = enemy.setFor > 0;
  enemy.setFor = enemy.slowed > 0 || hasStatus(enemy, 'soaked') ? sets.seconds : Math.max(0, enemy.setFor - step);
  const isSet = enemy.setFor > 0;
  if (isSet === was) return;
  Object.assign(enemy, isSet ? { weak: [...resist], resist: [] } : { weak: [...weak], resist: [...resist] });
  ctx.events?.emit(isSet ? 'jellySet' : 'jellyLoose', { enemyId: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z });
}

/** Another piece has come off it, and it throws that. */
function stepCrumbs({ ctx }, enemy, { crumbles: { at, move } }) {
  const due = at.filter((share) => enemy.hp <= enemy.maxHp * share).length;
  if (due <= enemy.crumbs) return;
  enemy.crumbs = due;
  enemy.queued = { move, wait: 0, near: false };
  ctx.events?.emit('cameOff', { enemyId: enemy.id, kind: enemy.kind, x: enemy.x, z: enemy.z, left: at.length - due });
}

/** One step of a monster that is awake. */
export function stepLarder(den, enemy, step) {
  const live = liveOf(enemy);
  if (live.sets) stepSetting(den, enemy, live, step);
  if (live.crumbles) stepCrumbs(den, enemy, live);
}

/** How many times its pace it goes at: there is less of it to carry. */
export const quickerBy = (enemy) => 1 + (liveOf(enemy).crumbles?.quicker ?? 0) * (enemy.crumbs ?? 0);
