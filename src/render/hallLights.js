// The lights over the halls. Each hangs nearest to some room that can be won, and until that room
// has been it is dim, and may stutter. Once it has, the lights go up one after the other, away
// from the room's door, and stay up. So the halls of a floor come back as its rooms do.

import { RNG, deriveSeed } from '../core/rng.js';
import { LightPools, poolMaterial } from './lightPools.js';

const EVERY = 4.6; // metres from one to the next
const SPREAD = 12; // metres a second that the going up goes
const LOOKS = {
  office: { color: 0xd8e6f2, dim: 0.3, stutters: 0.34 },
  lido: { color: 0xffc27a, dim: 0.36, stutters: 0 },
  undertow: { color: 0xffc888, dim: 0.34, stutters: 0 },
  orbit: { color: 0xc4d8ff, dim: 0.32, stutters: 0.18 },
  // Starlight, through the roof. Gold on a floor here is a lamp's, and says that nothing grows there.
  glasshouse: { color: 0xa8d8e8, dim: 0.26, stutters: 0 },
  kitchen: { color: 0xffca86, dim: 0.4, stutters: 0 },
};

/** Where they hang: `{ x, z, width, depth, color, roomId }`, the room being the nearest that can be won, or null. */
export function hallLightsOf(dungeon, color = 0xffffff) {
  const farFrom = ({ x, z, width, depth }, at) => Math.hypot(
    Math.max(x - at.x, 0, at.x - x - width), Math.max(z - at.z, 0, at.z - z - depth),
  );
  return (dungeon?.corridors ?? []).filter(({ width, depth, gate }) => !gate && Math.min(width, depth) > 1 && width * depth > 6)
    .flatMap(({ x, z, width, depth, rooms }) => {
      const [across, down] = [Math.max(1, Math.round(width / EVERY)), Math.max(1, Math.round(depth / EVERY))];
      return Array.from({ length: across * down }, (_, i) => {
        const at = { x: x + (((i % across) + 0.5) / across) * width, z: z + ((Math.floor(i / across) + 0.5) / down) * depth };
        const [nearest] = rooms.map((id) => dungeon.rooms[id]).filter(({ kind }) => kind === 'sealed')
          .map((room) => ({ id: room.id, far: farFrom(room, at) })).sort((a, b) => a.far - b.far || a.id - b.id);
        return { ...at, width: 7.6, depth: 7.6, color, roomId: nearest?.id ?? null, far: nearest?.far ?? 0 };
      });
    });
}

export class HallLights {
  constructor({ scene, dungeon, materials }) {
    const look = LOOKS[dungeon?.theme.look];
    this.lights = look ? hallLightsOf(dungeon, look.color) : [];
    if (this.lights.length === 0) return;
    this.look = look;
    const rng = new RNG(deriveSeed(dungeon.seed, 'hall-lights'));
    this.moods = this.lights.map(() => ({ stutters: rng.chance(look.stutters), at: rng.float(0, 60), level: null }));
    this.material = poolMaterial(materials, 0.24);
    this.pools = new LightPools({ parent: scene, material: this.material, spots: this.lights, name: 'HallLights' });
    this.wonAt = new Map(); // room id -> when it was seen to be won
  }

  sync(rooms, time) {
    if (!this.pools) return;
    const first = this.moods[0].level === null;
    for (const { id, state } of rooms) if (state === 'cleared' && !this.wonAt.has(id)) this.wonAt.set(id, first ? -Infinity : time);
    this.lights.forEach(({ roomId, far }, i) => {
      const mood = this.moods[i];
      const isUp = roomId === null || time - (this.wonAt.get(roomId) ?? Infinity) > 0.5 + far / SPREAD;
      let level = 1;
      if (!isUp) {
        // Mostly out for a moment now and then, and never for long.
        const beat = (time * 0.7 + mood.at) % 7;
        level = this.look.dim * (mood.stutters && beat < 0.9 && Math.sin(beat * 34) > -0.1 ? 2.1 : 1);
      }
      mood.level = level;
      this.pools.set(i, level);
    });
  }

  dispose() {
    this.pools?.dispose();
    this.material?.dispose();
  }
}
