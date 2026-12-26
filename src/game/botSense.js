// What the bot sees coming that no wind-up warns of any more, because it is already on its
// way: a sweep that turns, a hazard that moves, something in the air. And where to stand
// when only one place is safe.

import { gapAhead } from './hazards.js';
import { covers, sweepsOf, telegraphOf } from './telegraph.js';

const SWEEP_NEAR = 0.38; // Radians before a sweep reaches it.
const HAZARD_NEAR = 0.75;
const DANCE_NEAR = 2.6;
const PROJECTILE_SECONDS = 0.26;
const DWELT_SHARE = 0.4;
const GAP_NEAR = 7; // Metres off that a wall of shelves is walked round.

const gapBetween = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const toward = (from, to) => {
  const gap = Math.max(1e-6, gapBetween(from, to));
  return { x: (to.x - from.x) / gap, z: (to.z - from.z) / gap };
};
const reversed = ({ x, z }) => ({ x: -x, z: -z });

/** Through the strip as it comes, not on before it. */
function fromSweep(body, enemy) {
  if (!enemy.sweep || enemy.sweep.hold > 0) return null;
  const { dir } = enemy.sweep;
  const angle = Math.atan2(body.x - enemy.x, body.z - enemy.z);
  const comes = sweepsOf(enemy).some(({ facing, length }) => {
    const off = dir * Math.atan2(Math.sin(angle - facing), Math.cos(angle - facing));
    return off > -0.05 && off < SWEEP_NEAR && gapBetween(body, enemy) < length + body.radius;
  });
  if (!comes) return null;
  return { x: enemy.x, z: enemy.z, dirs: [{ x: -dir * Math.cos(angle), z: dir * Math.sin(angle) }] };
}

/** Out of the way of somebody who dances: across the leg they are on, as they come. */
function fromDance(body, enemy) {
  if (enemy.state !== 'swing' || enemy.charge?.leg === undefined) return null;
  const leg = sweepsOf(enemy)[0];
  if (!leg || !covers({ ...leg, x: enemy.x, z: enemy.z, length: Math.min(leg.length, DANCE_NEAR) }, body)) return null;
  const across = { x: Math.cos(leg.facing), z: -Math.sin(leg.facing) };
  const isAside = (body.x - enemy.x) * across.x + (body.z - enemy.z) * across.z >= 0;
  return { x: enemy.x, z: enemy.z, dirs: isAside ? [across, reversed(across)] : [reversed(across), across] };
}

function fromHazard(body, hazard) {
  const near = hazard.bodies.find((each) => !each.out && gapBetween(body, each) - hazard.radius - body.radius < (hazard.dwell > 0 ? 0 : HAZARD_NEAR));
  if (!near) return null;
  const away = toward(near, body);
  if (hazard.dwell > 0) {
    return (hazard.dwelt[body.id] ?? 0) > hazard.dwell * DWELT_SHARE ? { ...near, dirs: [away, { x: -away.z, z: away.x }, { x: away.z, z: -away.x }] } : null;
  }
  const ahead = { x: Math.sin(near.facing), z: Math.cos(near.facing) };
  if (ahead.x * away.x + ahead.z * away.z < 0) return null; // It has gone by.
  const side = { x: ahead.z, z: -ahead.x };
  const out = side.x * away.x + side.z * away.z >= 0 ? side : reversed(side);
  if (hazard.path === 'shelves') return { ...near, dirs: [reversed(ahead), out, reversed(out)] }; // Through them, at the last moment.
  return { ...near, dirs: [out, reversed(out), reversed(ahead)] };
}

function fromProjectile(body, { x, z, dirX, dirZ, speed, radius, burst = 0 }) {
  const along = (body.x - x) * dirX + (body.z - z) * dirZ;
  const beside = (body.x - x) * dirZ - (body.z - z) * dirX;
  if (along < 0 || along > speed * PROJECTILE_SECONDS || Math.abs(beside) > Math.max(radius, burst) + body.radius) return null;
  const side = { x: dirZ, z: -dirX };
  return { x, z, dirs: beside >= 0 ? [side, reversed(side)] : [reversed(side), side] };
}

/** The first thing about to touch a body, as { x, z, dirs }, with the ways to roll in the order to try them, or null. */
export function movingDanger(body, enemies, fields) {
  const theirs = (list = []) => list.filter(({ side }) => side !== body.side);
  for (const enemy of enemies) {
    const danger = fromSweep(body, enemy) ?? fromDance(body, enemy);
    if (danger) return danger;
  }
  for (const hazard of theirs(fields?.hazards)) {
    const danger = fromHazard(body, hazard);
    if (danger) return danger;
  }
  for (const projectile of theirs(fields?.projectiles)) {
    const danger = fromProjectile(body, projectile);
    if (danger) return danger;
  }
  return null;
}

/** The middle of the ring that a body has to be in by the time it closes, or the gap in the next wall of shelves, or null. */
export function safeSpot(body, enemies, fields) {
  for (const hazard of fields?.hazards ?? []) {
    if (hazard.path !== 'shelves' || hazard.side === body.side) continue;
    const gap = gapAhead(hazard, body);
    if (gap && gap.near < GAP_NEAR && gapBetween(gap, body) > 0.5) return { x: gap.x, z: gap.z, inside: true };
  }
  for (const enemy of enemies) {
    const area = telegraphOf(enemy).find(({ kind, band, helps }) => kind === 'donut' && !band && !helps);
    if (area && gapBetween(body, area) > area.inner - 0.7 && gapBetween(body, area) < area.radius + 1) return { x: area.x, z: area.z, inside: !covers(area, body) };
  }
  return null;
}
