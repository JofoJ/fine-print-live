// The lamps of a floor: a few real lights, lent to whichever lamps are nearest. How many
// lights there are never changes while a floor is up, as the shaders would be built again.

import * as THREE from 'three';

const LIGHTS = 6;
const FADE_SECONDS = 0.35;

export class Lamps {
  constructor(scene) {
    this.scene = scene;
    this.lamps = []; // { x, y, z, color, intensity, distance, roomId }
    this.seen = new Map(); // room id -> whether it has been seen
    this.slots = []; // { light, lamp, power }
  }

  /** The lamps of a room. The first on a floor bring the lights with them. */
  addRoom(roomId, lamps) {
    this.lamps.push(...lamps.map((lamp) => ({ y: 2, ...lamp, roomId })));
    if (lamps.length === 0 || this.slots.length > 0) return;
    for (let i = 0; i < LIGHTS; i += 1) {
      const light = new THREE.PointLight(0xffffff, 0, 1, 2);
      light.name = `Lamp:${i}`;
      this.scene.add(light);
      this.slots.push({ light, lamp: null, power: 0 });
    }
  }

  setRoomSeen(roomId, seen) {
    this.seen.set(roomId, seen);
  }

  clear() {
    for (const { light } of this.slots) {
      this.scene.remove(light);
      light.dispose();
    }
    this.lamps = [];
    this.slots = [];
    this.seen.clear();
  }

  /** Light the lamps nearest a point. One that is no longer among them fades before its light goes elsewhere. */
  update(focus, dt) {
    if (this.slots.length === 0) return;
    const wanted = this.lamps
      .filter(({ roomId }) => this.seen.get(roomId) !== false)
      .map((lamp) => ({ lamp, far: Math.hypot(lamp.x - focus.x, lamp.z - focus.z) }))
      .sort((a, b) => a.far - b.far)
      .slice(0, LIGHTS)
      .map(({ lamp }) => lamp);
    const waiting = wanted.filter((lamp) => !this.slots.some((slot) => slot.lamp === lamp));
    for (const slot of this.slots) {
      const keep = wanted.includes(slot.lamp);
      slot.power = Math.max(0, Math.min(1, slot.power + (keep ? dt : -dt) / FADE_SECONDS));
      if (!keep && slot.power === 0) {
        slot.lamp = waiting.shift() ?? null;
        if (slot.lamp) {
          const { x, y, z, color, distance } = slot.lamp;
          slot.light.position.set(x, y, z);
          slot.light.color.set(color);
          slot.light.distance = distance;
        }
      }
      slot.light.intensity = slot.lamp ? slot.lamp.intensity * slot.power : 0;
    }
  }
}
