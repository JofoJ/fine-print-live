// Where skills that move their caster end, cast through the Intent. castEnds.json holds
// what this gave on ceb18aa, the last version in which one could end up stuck.
import { clearIntent } from '../../src/core/intent.js';
import { RNG } from '../../src/core/rng.js';
import { changeSheet } from '../../src/game/contestants.js';
import { createSim } from '../../src/game/sim.js';
import { installExactMath } from '../../src/net/exactMath.js';

installExactMath(); // The same bits on any computer.

const SKILLS = ['stapler', 'phase_step', 'antigrav_lift', 'frontstab', 'shadowstep'];

/** `count` casts from tiles of a floor drawn from its number, as [skill, tile x, tile z, end x, end z]. */
export function castEnds(floor, count) {
  const rng = new RNG(`cast-ends-${floor}`);
  const sim = createSim({ seed: 'cast-ends', floor, sandbox: true });
  const me = sim.game.local();
  const { body, intent } = me;
  const tiles = [...sim.floor.dungeon.floorMap.keys()].map((key) => key.split(',').map(Number))
    .filter(([x, z]) => sim.collision.isFree(x + 0.5, z + 0.5, body.radius, { as: 'contestant' }));
  return Array.from({ length: count }, (_, n) => {
    const skill = SKILLS[n % SKILLS.length];
    const [x, z] = rng.pick(tiles);
    const way = rng.float(0, Math.PI * 2);
    changeSheet(body.ctx, me, {
      ...me.sheet, skills: { ...me.sheet.skills, [skill]: 1 }, loadout: [skill, ...me.sheet.loadout.slice(1)],
    });
    me.cooldowns = {};
    body.setPosition(x + 0.5, z + 0.5, 0);
    for (let i = 0; i < 60; i += 1) {
      clearIntent(intent);
      Object.assign(intent, { hasAim: true, aimX: x + 0.5 + Math.sin(way) * 8, aimZ: z + 0.5 + Math.cos(way) * 8 });
      intent.skillPressed[0] = i === 0;
      sim.game.step();
    }
    return [skill, x, z, body.x, body.z];
  });
}
