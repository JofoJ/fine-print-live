// What a monster of the live content does about what happens to it or because of it, when
// that is not a move: the traits that content/live/monsters.js lists. They are data there,
// and each is one rule here.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { hearAct } from './doubleAct.js';
import { hearHelpings } from './helpings.js';
import { sendOn } from './larder.js';
import { levy } from './levy.js';
import { hearCrew } from './noStrings.js';
import { hearShow } from './otherHost.js';
import { hearManners } from './removers.js';

/** Listen for what the traits answer to. Returns what stops it. */
export function installTraits({ events, enemies, interrupt, lastSkills, ctx }) {
  const liveOf = (id) => {
    const enemy = enemies.get(id);
    return enemy && LIVE_MONSTERS[enemy.kind] ? { enemy, live: LIVE_MONSTERS[enemy.kind] } : null;
  };

  /** One that is no star of the room is noted down by whoever has them all up again. Half a swarm stays down. */
  function fellNear({ kind, roomId, size, x, z }, { poise, boss, errand }) {
    if (poise || boss || errand || size === 'small') return;
    const raiser = [...enemies.values()].find((other) => other.alive && other.roomId === roomId && LIVE_MONSTERS[other.kind]?.revives);
    if (!raiser) return;
    const { seconds, share } = LIVE_MONSTERS[raiser.kind].revives;
    raiser.fallen.push({ kind, x, z, left: seconds, of: seconds, share });
  }

  const heard = {
    hit({ targetId, side, type, dot, killed }) {
      const { enemy, live } = liveOf(targetId) ?? {};
      if (!enemy || dot || killed || side === enemy.side) return;
      if (live.hush?.type === type) {
        interrupt(enemy);
        enemy.hushed = live.hush.seconds;
      }
      const { topples } = live;
      if (topples?.type === type && enemy.state === 'recover' && enemy.move === topples.move) {
        ctx.combat.applyStatus(enemy, 'stunned', topples.seconds);
      }
    },
    contestantHit({ id, sourceId, damage, dot }) {
      const { enemy, live } = liveOf(sourceId) ?? {};
      if (enemy?.alive && live.tolls && !dot) levy(ctx, enemy, { id }, live.tolls);
      if (enemy?.alive && live.feeds) ctx.combat.heal(enemy, damage * live.feeds);
    },
    kill({ targetId, by }) {
      const { enemy, live } = liveOf(targetId) ?? {};
      if (enemy) fellNear(enemy, live);
      if (enemy && live.revives) ctx.events.emit('reviverBroken', { x: enemy.x, z: enemy.z });
      if (enemy && live.leftBehind && !enemy.spent) ctx.fields.spawnZone({ source: enemy, record: live.leftBehind, x: enemy.x, z: enemy.z });
      if (enemy && live.sentOn) sendOn(ctx, enemy, by);
    },
    skillCast({ id, skillId }) {
      lastSkills[id] = skillId;
    },
  };
  const listening = [heard, hearManners({ ctx, enemies }), hearHelpings({ ctx, enemies }), hearCrew({ ctx, enemies }), hearAct({ ctx, enemies }), hearShow({ ctx, enemies })].flatMap(Object.entries);
  for (const [name, hear] of listening) events.on(name, hear);
  return () => {
    for (const [name, hear] of listening) events.off(name, hear);
  };
}

/** Whether any living contestant within sight looks a monster's way. */
export function isWatched(enemy, contestants, sees) {
  return contestants.some(({ body }) => {
    if (body.dead || !sees(body)) return false;
    const dx = enemy.x - body.x;
    const dz = enemy.z - body.z;
    return dx * Math.sin(body.facing) + dz * Math.cos(body.facing) > 0.5 * Math.hypot(dx, dz);
  });
}
