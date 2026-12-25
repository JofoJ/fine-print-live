// How light each room is, whatever lamps there are in it: dim while it has only been glimpsed
// through glass, as it is made while anybody might be fighting in it, and warmer and brighter for
// good once it has been cleared. While a segment is played in it the lights go down again, so that
// a warning on the floor is read as it is in any fight. A room's own copies of its materials carry it, so it costs no
// draw and no light, and two rooms of one style can differ.

import * as THREE from 'three';

/** What the colors of a room are multiplied by, and how much there is of what glows in it. */
const LOOKS = Object.freeze({
  glimpsed: { color: new THREE.Color(0.34, 0.38, 0.48), glow: 0.4 },
  seen: { color: new THREE.Color(1, 1, 1), glow: 1 },
  played: { color: new THREE.Color(1, 1, 1), glow: 1.15 },
  cleared: { color: new THREE.Color(1.34, 1.24, 1.1), glow: 1.15 },
});
const DARK = Object.freeze({ color: new THREE.Color(0, 0, 0), glow: 0 });
const SECONDS = 1.1;

export class RoomLight {
  constructor() {
    this.rooms = new Map(); // room id -> { copies: Map(material -> { material, color, emissive }), color, glow, from, to, since }
  }

  #room(roomId) {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, { copies: new Map(), color: new THREE.Color(1, 1, 1), glow: 1, from: null, to: null, since: null });
    }
    return this.rooms.get(roomId);
  }

  /** Give the meshes of a room copies of their materials that are this room's alone. */
  take(roomId, meshes) {
    const { copies } = this.#room(roomId);
    for (const mesh of meshes) {
      const { material } = mesh;
      if (!copies.has(material)) {
        const own = material.clone();
        own.name = material.name;
        copies.set(material, { material: own, color: material.color.clone(), emissive: material.emissiveIntensity ?? null });
      }
      mesh.material = copies.get(material).material;
    }
  }

  /** Start a room on its way to a look, or with `snap` put it there. Null is for one that is not drawn. */
  aim(roomId, look, snap = false) {
    const room = this.#room(roomId);
    if (look === null) {
      room.to = null;
      return;
    }
    // Out of the dark, for a room that was not drawn before.
    room.from = room.to ? { color: room.color.clone(), glow: room.glow } : look === 'glimpsed' ? DARK : LOOKS.seen;
    room.to = LOOKS[look];
    room.since = null;
    this.#set(room, snap ? 1 : 0);
  }

  #set(room, share) {
    const { from, to } = room;
    room.color.copy(from.color).lerp(to.color, share);
    room.glow = from.glow + (to.glow - from.glow) * share;
    for (const { material, color, emissive } of room.copies.values()) {
      if (material.isMeshBasicMaterial) material.color.copy(color).multiplyScalar(room.glow);
      else material.color.copy(color).multiply(room.color);
      if (emissive !== null) material.emissiveIntensity = emissive * room.glow;
    }
    if (share === 1) room.from = null;
  }

  animate(time) {
    for (const room of this.rooms.values()) {
      if (!room.from || !room.to) continue;
      room.since ??= time;
      this.#set(room, Math.min(1, Math.max(0, (time - room.since) / SECONDS)));
    }
  }

  dispose() {
    for (const { copies } of this.rooms.values()) for (const { material } of copies.values()) material.dispose();
    this.rooms.clear();
  }
}
