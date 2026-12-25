// What a monster of the live content does about what happens to it or because of it, when
// that is not a move: the traits that content/live/monsters.js lists. They are data there,
// and each is one rule here.

import { LIVE_MONSTERS } from './content/live/monsters.js';
import { changeSheet } from './contestants.js';

/** Listen for what the traits answer to. Returns what stops it. */
export function installTraits({ events, enemies, interrupt, lastSkills, ctx }) {
  const liveOf = (id) => {
    const enemy = enemies.get(id);
    return enemy && LIVE_MONSTERS[enemy.kind] ? { enemy, live: LIVE_MONSTERS[enemy.kind] } : null;
  };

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
      if (enemy?.alive && live.tolls && !dot) takeToll(ctx, enemy, live.tolls, id);
      if (enemy?.alive && live.feeds) ctx.combat.heal(enemy, damage * live.feeds);
    },
    kill({ targetId }) {
      const { enemy, live } = liveOf(targetId) ?? {};
      if (enemy && live.leftBehind && !enemy.spent) ctx.fields.spawnZone({ source: enemy, record: live.leftBehind, x: enemy.x, z: enemy.z });
    },
    skillCast({ id, skillId }) {
      lastSkills[id] = skillId;
    },
  };
  for (const [name, hear] of Object.entries(heard)) events.on(name, hear);
  return () => {
    for (const [name, hear] of Object.entries(heard)) events.off(name, hear);
  };
}

/** Take a share of the gold of whoever was hit. It is on the monster until somebody beats it: see loot.js. */
function takeToll(ctx, enemy, { share, least }, id) {
  const contestant = ctx.game.contestants.find((entry) => entry.id === id);
  const gold = contestant?.sheet.gold ?? 0;
  const amount = Math.min(gold, Math.max(least, Math.round(gold * share)));
  if (amount <= 0) return;
  changeSheet(ctx, contestant, { ...contestant.sheet, gold: gold - amount });
  enemy.taken += amount;
  ctx.events?.emit('repossessed', { id, enemyId: enemy.id, amount, x: enemy.x, z: enemy.z });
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
