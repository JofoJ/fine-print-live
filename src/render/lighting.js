import * as THREE from 'three';
import { RNG } from '../core/rng.js';
import { ParticleCloud } from './particles.js';

const TAU = Math.PI * 2;

export const TORCH_CONFIG = Object.freeze({
  color: 0xffa24c,
  intensity: 58,
  distance: 15,
  decay: 2,
  height: 1.12,
  lightOffsetY: -0.5,
  shadowMapSize: 512,
});

export const FLAME_CONFIG = Object.freeze({
  color: 0xffa54b,
  intensity: 19,
  distance: 8.5,
  decay: 2,
});

export const AMBIENT_CONFIG = Object.freeze({
  sky: 0x8299c2,
  ground: 0x20232d,
  intensity: 0.95,
});

const EMBERS_PER_FLAME = 12;
const EMBER_MAX = 256;
const DUST_COUNT = 64;

function flicker(time, phase) {
  return 1
    + 0.065 * Math.sin(time * 11.7 + phase)
    + 0.045 * Math.sin(time * 23.3 + phase * 1.7)
    + 0.025 * Math.sin(time * 41.1 + phase * 0.6);
}

function createFlameVisual(materials, scale, phase, tint = null) {
  const outerMat = materials.getSprite('flame').clone();
  const innerMat = materials.getSprite('flame').clone();
  const glowMat = materials.getSprite('glint').clone();
  if (tint === null || tint === undefined) {
    outerMat.color.set(0xffd39a);
    innerMat.color.set(0xfff3cf);
    glowMat.color.set(0xff9a45);
  } else {
    const base = new THREE.Color(tint);
    outerMat.color.copy(base.clone().lerp(new THREE.Color(0xffffff), 0.28));
    innerMat.color.copy(base.clone().lerp(new THREE.Color(0xffffff), 0.68));
    glowMat.color.copy(base);
  }
  outerMat.opacity = 0.96;
  outerMat.rotation = 0;
  innerMat.opacity = 0.92;
  innerMat.rotation = 0;
  glowMat.opacity = 0.22;

  const group = new THREE.Group();
  group.name = 'FlameVisual';

  const glow = new THREE.Sprite(glowMat);
  glow.scale.set(1.3 * scale, 1.3 * scale, 1);
  glow.position.y = 0.18 * scale;
  glow.renderOrder = 4;
  group.add(glow);

  const outer = new THREE.Sprite(outerMat);
  outer.center.set(0.5, 0.12);
  outer.scale.set(0.62 * scale, 0.98 * scale, 1);
  outer.position.y = 0;
  outer.renderOrder = 5;
  group.add(outer);

  const inner = new THREE.Sprite(innerMat);
  inner.center.set(0.5, 0.1);
  inner.scale.set(0.36 * scale, 0.62 * scale, 1);
  inner.position.y = 0.01;
  inner.renderOrder = 6;
  group.add(inner);

  return { group, glow, outer, inner, outerMat, innerMat, glowMat, scale, phase };
}

function updateFlameVisual(visual, time, energy = 1) {
  const { scale, phase } = visual;
  const f = flicker(time, phase);
  const sway = Math.sin(time * 8.3 + phase * 1.4);

  visual.outer.scale.set(
    scale * 0.62 * (1 + 0.05 * Math.sin(time * 17.1 + phase)),
    scale * 0.98 * f * energy,
    1,
  );
  visual.inner.scale.set(
    scale * 0.36 * (1 + 0.07 * Math.sin(time * 21.3 + phase * 2)),
    scale * 0.62 * (1 + 0.09 * Math.sin(time * 27.7 + phase)) * energy,
    1,
  );
  visual.glow.scale.setScalar(scale * (1.3 + 0.12 * Math.sin(time * 9.1 + phase)) * energy);
  visual.outer.position.y = 0.018 * Math.sin(time * 19.3 + phase);
  visual.outer.position.x = 0.025 * scale * sway;
  visual.outerMat.rotation = 0.08 * Math.sin(time * 13.7 + phase);
  visual.innerMat.rotation = -0.11 * Math.sin(time * 17.3 + phase * 1.3);
  visual.glowMat.opacity = 0.17 + 0.07 * f;
}

/**
 * Lighting rig: cold hemisphere ambient, the hero's shadow-casting torch, and
 * per-room sets of lit wall torches/braziers plus cold accents. Only the
 * active room's lights and flame sprites are enabled.
 */
export class LightingRig {
  constructor({ scene, materials, textures, seed = 'lighting' }) {
    this.scene = scene;
    this.materials = materials;
    this.textures = textures;
    this.rng = new RNG(seed);
    this.rooms = new Map();
    this.activeRooms = new Set();
    this.activeRoom = null;
    this.pointScale = 34;
    this.torchTier = 0;
    this.depthMood = { darker: 0, colder: 0 };
    this.adaptiveLevel = 0;

    this.hemi = new THREE.HemisphereLight(AMBIENT_CONFIG.sky, AMBIENT_CONFIG.ground, AMBIENT_CONFIG.intensity);
    this.hemi.name = 'ColdHemisphere';
    this.scene.add(this.hemi);

    this.#createTorchRig();
    this.#createParticles();
  }

  #createTorchRig() {
    this.torchRig = new THREE.Group();
    this.torchRig.name = 'HeroTorchRig';
    this.torchAttached = false;
    this._torchWorld = new THREE.Vector3();

    // The rig is just the visible flame plus its shadow-casting light. T09
    // attaches it to the hero's raised torch hand.
    this.torchFlame = createFlameVisual(this.materials, 1.12, 0.37);
    this.torchFlame.group.position.set(0, 0, 0);
    this.torchRig.add(this.torchFlame.group);

    this.lanternLight = new THREE.PointLight(
      TORCH_CONFIG.color,
      TORCH_CONFIG.intensity,
      TORCH_CONFIG.distance,
      TORCH_CONFIG.decay,
    );
    this.lanternLight.name = 'HeroLanternLight';
    this.lanternLight.position.set(0, TORCH_CONFIG.lightOffsetY, 0);
    this.lanternLight.castShadow = true;
    this.lanternLight.shadow.mapSize.set(TORCH_CONFIG.shadowMapSize, TORCH_CONFIG.shadowMapSize);
    this.lanternLight.shadow.camera.near = 0.15;
    this.lanternLight.shadow.camera.far = TORCH_CONFIG.distance + 1;
    this.lanternLight.shadow.bias = -0.0018;
    this.lanternLight.shadow.normalBias = 0.035;
    this.lanternLight.shadow.radius = 2;
    this.torchRig.add(this.lanternLight);

    this.scene.add(this.torchRig);
    this.setTorchPosition(-0.4, 0.55);
  }

  #createParticles() {
    this.emberCloud = new ParticleCloud({
      texture: this.textures.ember,
      max: EMBER_MAX,
      blending: THREE.AdditiveBlending,
      renderOrder: 7,
      name: 'EmberCloud',
    });
    this.scene.add(this.emberCloud.points);
    this.emberCloud.clear();

    this.dustCloud = new ParticleCloud({
      texture: this.textures.glint,
      max: DUST_COUNT,
      blending: THREE.AdditiveBlending,
      renderOrder: 6,
      name: 'DustMotes',
    });
    this.scene.add(this.dustCloud.points);

    this.dust = Array.from({ length: DUST_COUNT }, () => ({
      x: this.rng.float(-5.4, 5.4),
      y: this.rng.float(0.25, 2.25),
      z: this.rng.float(-4.0, 4.0),
      phase: this.rng.float(0, TAU),
      speed: this.rng.float(0.12, 0.4),
      amp: this.rng.float(0.08, 0.3),
      size: this.rng.float(0.035, 0.075),
      twinkle: this.rng.float(1.1, 3.2),
    }));
    this.#updateDust(0);
  }

  /** Apply theme palette and cumulative depth mood: dimmer, colder ambient. */
  setDepthMood({ darker = 0, colder = 0, ambientTint = null, ambientScale = 1 } = {}) {
    const scale = Number.isFinite(Number(ambientScale)) ? Math.max(0.5, Number(ambientScale)) : 1;
    this.depthMood = {
      darker: Math.max(0, Number(darker) || 0),
      colder: Math.max(0, Number(colder) || 0),
      ambientTint: ambientTint ?? null,
      ambientScale: scale,
    };
    this.hemi.intensity = AMBIENT_CONFIG.intensity * scale
      * (1 - Math.min(0.35, this.depthMood.darker) * 0.55);
    const sky = new THREE.Color(AMBIENT_CONFIG.sky);
    if (ambientTint !== null && ambientTint !== undefined) {
      sky.lerp(new THREE.Color(ambientTint), 0.6);
    }
    sky.lerp(new THREE.Color(0x5c7cc0), Math.min(0.5, this.depthMood.colder));
    this.hemi.color.copy(sky);
    return { ...this.depthMood, ambientIntensity: this.hemi.intensity };
  }

  /** Torch upgrades widen the light pool and brighten the flame. */
  setTorchPower(tier) {
    this.torchTier = Math.max(0, Math.floor(Number(tier) || 0));
    return this.getInfo().torch;
  }

  setPointScale(scale) {
    this.pointScale = Math.max(1, scale);
    this.emberCloud.setPointScale(this.pointScale);
    this.dustCloud.setPointScale(this.pointScale);
  }

  /** Detached fallback positioning (used before the hero rig exists). */
  setTorchPosition(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) throw new TypeError('Torch position must be finite');
    if (this.torchAttached) throw new Error('Torch is attached to the hero; move the hero instead');
    this.torchRig.position.set(x, TORCH_CONFIG.height - TORCH_CONFIG.lightOffsetY, z);
    this.torchRig.updateWorldMatrix(true, false);
    return this.getTorchPosition();
  }

  /**
   * Re-parent the flame and light to an anchor (the hero's torch hand). The
   * anchor's world position is the flame base; the light sits slightly below
   * it so its warm pool still reaches the floor generously.
   */
  attachTorchTo(anchor, { lightOffsetY = TORCH_CONFIG.lightOffsetY } = {}) {
    if (!anchor) throw new Error('attachTorchTo requires an anchor object');
    if (this.torchRig.parent) this.torchRig.parent.remove(this.torchRig);
    this.torchRig.position.set(0, 0, 0);
    this.torchRig.rotation.set(0, 0, 0);
    this.torchFlame.group.position.set(0, 0, 0);
    this.lanternLight.position.set(0, lightOffsetY, 0);
    anchor.add(this.torchRig);
    this.torchAttached = true;
    this.torchRig.updateWorldMatrix(true, false);
    return this.getTorchPosition();
  }

  getTorchPosition() {
    this.lanternLight.getWorldPosition(this._torchWorld);
    return {
      x: this._torchWorld.x,
      y: this._torchWorld.y,
      z: this._torchWorld.z,
    };
  }

  /** Remove every room light set (floor change). The hero torch rig stays. */
  resetRooms() {
    for (const room of this.rooms.values()) {
      if (room.group.parent) room.group.parent.remove(room.group);
      for (const flame of room.flames) {
        flame.visual.outerMat.dispose();
        flame.visual.innerMat.dispose();
        flame.visual.glowMat.dispose();
      }
    }
    this.rooms.clear();
    this.activeRooms.clear();
    this.activeRoom = null;
    this.emberCloud.clear();
  }

  addRoom(roomId, { flameSlots = [], coldAccents = [], flameTint = null } = {}) {
    if (this.rooms.has(roomId)) return this.rooms.get(roomId);

    const group = new THREE.Group();
    group.name = `RoomLights:${roomId}`;
    this.scene.add(group);

    const room = {
      id: roomId,
      group,
      active: false,
      flames: [],
      coldLights: [],
      flameTint: flameTint ?? null,
      flameColor: flameTint ?? FLAME_CONFIG.color,
    };

    for (const slot of flameSlots) {
      const scale = slot.scale ?? 1;
      const phase = this.rng.float(0, TAU);
      const visual = createFlameVisual(this.materials, scale, phase, room.flameTint);
      visual.group.position.set(slot.x, slot.y, slot.z);
      group.add(visual.group);

      const baseIntensity = FLAME_CONFIG.intensity * Math.max(0.62, Math.min(1.25, scale));
      const light = new THREE.PointLight(
        room.flameColor,
        baseIntensity,
        FLAME_CONFIG.distance * Math.max(0.8, Math.min(1.15, scale)),
        FLAME_CONFIG.decay,
      );
      light.name = `FlameLight:${roomId}`;
      light.position.set(slot.x, slot.y + 0.3, slot.z);
      light.castShadow = false;
      group.add(light);

      const embers = [];
      for (let i = 0; i < EMBERS_PER_FLAME; i += 1) {
        embers.push({
          x: slot.x,
          y: slot.y,
          z: slot.z,
          vx: 0,
          vy: 0,
          vz: 0,
          life: this.rng.float(0, 1),
          maxLife: 1,
          size: 0.05,
          driftPhase: this.rng.float(0, TAU),
          driftSpeed: this.rng.float(1.5, 3.5),
        });
      }

      room.flames.push({
        slot,
        scale,
        phase,
        visual,
        light,
        baseIntensity,
        embers,
        emberInitialized: false,
      });
    }

    for (const accent of coldAccents) {
      const baseIntensity = accent.intensity ?? 6;
      const light = new THREE.PointLight(
        accent.color ?? 0x3f7dff,
        baseIntensity,
        accent.distance ?? 5,
        2,
      );
      light.name = `ColdAccent:${roomId}`;
      light.position.set(accent.x, accent.y ?? 0.55, accent.z);
      light.castShadow = false;
      group.add(light);
      room.coldLights.push({
        light,
        baseIntensity,
        phase: this.rng.float(0, TAU),
        kind: accent.kind ?? 'rune',
        color: accent.color ?? 0x3f7dff,
      });
    }

    this.rooms.set(roomId, room);
    this.#applyRoomVisibility(room);
    return room;
  }

  #applyRoomVisibility(room) {
    const active = room.active;
    room.group.visible = active;
    const primary = room.id === this.activeRoom;
    const level = this.adaptiveLevel;
    let maxFlames = room.flames.length;
    if (active && level === 1) maxFlames = primary ? room.flames.length : Math.min(1, room.flames.length);
    else if (active && level >= 2) maxFlames = primary ? Math.min(2, room.flames.length) : 0;
    for (let i = 0; i < room.flames.length; i += 1) {
      const flame = room.flames[i];
      const visible = active && i < maxFlames;
      flame.light.visible = visible;
      flame.visual.group.visible = visible;
    }
    const showCold = active && (level === 0 || primary);
    for (const cold of room.coldLights) cold.light.visible = showCold;
  }

  /** Adaptive quality: keep the active room lit, trim extra lights if slow. */
  setAdaptiveLevel(level) {
    const next = Math.max(0, Math.min(2, Math.floor(Number(level) || 0)));
    if (next === this.adaptiveLevel) return this.getInfo();
    this.adaptiveLevel = next;
    const mapSize = next >= 2 ? 256 : TORCH_CONFIG.shadowMapSize;
    if (this.lanternLight.shadow.mapSize.x !== mapSize) {
      this.lanternLight.shadow.mapSize.set(mapSize, mapSize);
      if (this.lanternLight.shadow.map) {
        this.lanternLight.shadow.map.dispose();
        this.lanternLight.shadow.map = null;
      }
    }
    for (const room of this.rooms.values()) this.#applyRoomVisibility(room);
    return this.getInfo();
  }

  setActiveRoom(roomId) {
    return this.setActiveRooms(roomId ? [roomId] : []);
  }

  /** Enable lights, flames, and embers for a set of room ids (culling). */
  setActiveRooms(roomIds = []) {
    const wanted = Array.isArray(roomIds) ? roomIds : [roomIds];
    this.activeRooms = new Set(wanted.filter((id) => this.rooms.has(id)));
    this.activeRoom = this.activeRooms.size > 0 ? [...this.activeRooms][0] : null;

    for (const room of this.rooms.values()) {
      room.active = this.activeRooms.has(room.id);
      this.#applyRoomVisibility(room);
      if (room.active) {
        for (const flame of room.flames) {
          if (!flame.emberInitialized) {
            for (const ember of flame.embers) this.#respawnEmber(flame, ember, true);
            flame.emberInitialized = true;
          }
        }
      }
    }
    if (this.activeRooms.size === 0) this.emberCloud.clear();
    return this.getInfo();
  }

  #respawnEmber(flame, ember, randomLife = false) {
    const { slot, scale } = flame;
    const rng = this.rng;
    ember.maxLife = rng.float(0.75, 1.75);
    ember.life = randomLife ? rng.float(0.05, ember.maxLife) : ember.maxLife;
    ember.x = slot.x + rng.float(-0.12, 0.12) * scale;
    ember.y = slot.y + rng.float(0.02, 0.12) * scale;
    ember.z = slot.z + rng.float(-0.1, 0.1) * scale;
    ember.vx = rng.float(-0.18, 0.18) * scale;
    ember.vz = rng.float(-0.18, 0.18) * scale;
    ember.vy = rng.float(0.36, 0.82) * scale;
    ember.size = rng.float(0.04, 0.085) * scale;
    ember.driftPhase = rng.float(0, TAU);
    ember.driftSpeed = rng.float(1.5, 3.5);
  }

  #updateEmbers(room, dt, startIndex = 0) {
    let index = startIndex;
    for (const flame of room.flames) {
      if (!flame.light.visible) continue;
      for (const ember of flame.embers) {
        ember.life -= dt;
        if (ember.life <= 0) this.#respawnEmber(flame, ember);
        const age = ember.maxLife - ember.life;
        ember.x += (ember.vx + Math.sin(ember.driftPhase + age * ember.driftSpeed) * 0.08) * dt;
        ember.z += (ember.vz + Math.cos(ember.driftPhase * 1.3 + age * ember.driftSpeed * 0.8) * 0.08) * dt;
        ember.y += ember.vy * dt;
        ember.vy += 0.12 * dt;

        if (index < EMBER_MAX) {
          const ageFraction = Math.min(1, Math.max(0, age / ember.maxLife));
          const alpha = Math.min(1, ageFraction * 7) * Math.pow(1 - ageFraction, 0.65);
          const heat = 1 - ageFraction;
          this.emberCloud.write(
            index,
            ember.x,
            ember.y,
            ember.z,
            ember.size * (0.75 + 0.45 * heat),
            1,
            0.42 + 0.38 * heat,
            0.1 + 0.2 * heat,
            alpha * 0.95,
          );
          index += 1;
        }
      }
    }
    return index;
  }

  #updateDust(time) {
    const torch = this.getTorchPosition();
    const influenceRadius = TORCH_CONFIG.distance * 0.58;
    for (let i = 0; i < this.dust.length; i += 1) {
      const mote = this.dust[i];
      const x = mote.x + Math.sin(time * mote.speed + mote.phase) * mote.amp;
      const y = mote.y + Math.sin(time * mote.speed * 0.7 + mote.phase * 1.7) * mote.amp * 0.45;
      const z = mote.z + Math.cos(time * mote.speed * 0.8 + mote.phase) * mote.amp;
      const distance = Math.hypot(x - torch.x, (y - torch.y) * 0.7, z - torch.z);
      let influence = Math.max(0, 1 - distance / influenceRadius);
      influence = influence * influence * (3 - 2 * influence);
      const twinkle = 0.55 + 0.45 * Math.sin(time * mote.twinkle + mote.phase * 3);
      const alpha = (0.045 + 0.4 * influence) * twinkle;
      const r = 0.52 + 0.48 * influence;
      const g = 0.64 + 0.18 * influence;
      const b = 0.86 - 0.31 * influence;
      this.dustCloud.write(i, x, y, z, mote.size * (0.8 + 0.35 * influence), r, g, b, alpha);
    }
    this.dustCloud.commit();
  }

  update(time, dt) {
    const torchFlicker = Math.pow(flicker(time, 0.37), 1.55);
    const torchPower = 1 + this.torchTier * 0.16;
    this.lanternLight.intensity = TORCH_CONFIG.intensity * torchFlicker * torchPower;
    this.lanternLight.position.set(
      Math.sin(time * 17.3) * 0.024 + Math.sin(time * 29.1) * 0.013,
      TORCH_CONFIG.lightOffsetY + Math.sin(time * 23.7) * 0.018,
      Math.cos(time * 15.7) * 0.024,
    );
    updateFlameVisual(this.torchFlame, time, 1.08 + this.torchTier * 0.045);

    const activeRooms = [...this.activeRooms]
      .map((id) => this.rooms.get(id))
      .filter(Boolean);
    if (activeRooms.length > 0) {
      let emberIndex = 0;
      for (const room of activeRooms) {
        for (const flame of room.flames) {
          if (!flame.light.visible) continue;
          const f = flicker(time, flame.phase);
          flame.light.intensity = flame.baseIntensity * (0.86 + 0.2 * f);
          flame.light.position.x = flame.slot.x + Math.sin(time * 12.9 + flame.phase) * 0.035;
          flame.light.position.z = flame.slot.z + Math.cos(time * 11.1 + flame.phase) * 0.035;
          flame.light.position.y = flame.slot.y + 0.3 + Math.sin(time * 19.7 + flame.phase) * 0.018;
          updateFlameVisual(flame.visual, time, 1);
        }
        for (const cold of room.coldLights) {
          if (!cold.light.visible) continue;
          cold.light.intensity = cold.baseIntensity
            * (0.86 + 0.12 * Math.sin(time * 1.7 + cold.phase) + 0.05 * Math.sin(time * 5.3 + cold.phase * 2));
        }
        emberIndex = this.#updateEmbers(room, dt, emberIndex);
      }
      for (let i = emberIndex; i < EMBER_MAX; i += 1) this.emberCloud.alphas[i] = 0;
      this.emberCloud.commit();
    }

    this.#updateDust(time);
  }

  getInfo() {
    const activeRooms = [...this.activeRooms]
      .map((id) => this.rooms.get(id))
      .filter(Boolean);
    const flameLights = activeRooms.reduce(
      (total, room) => total + room.flames.filter((flame) => flame.light.visible).length,
      0,
    );
    const coldLights = activeRooms.reduce(
      (total, room) => total + room.coldLights.filter((cold) => cold.light.visible).length,
      0,
    );
    const embers = activeRooms.reduce(
      (total, room) => total + room.flames.reduce(
        (sum, flame) => sum + (flame.light.visible ? flame.embers.length : 0),
        0,
      ),
      0,
    );
    const torch = this.getTorchPosition();
    const primaryRoom = activeRooms[0] ?? null;
    return {
      activeRoom: this.activeRoom,
      activeRooms: [...this.activeRooms],
      rooms: this.rooms.size,
      activePointLights: 1 + flameLights + coldLights,
      flameLights,
      activeFlames: flameLights,
      coldLights,
      flameTint: primaryRoom?.flameTint ?? null,
      coldKinds: activeRooms.flatMap((room) => room.coldLights.map((cold) => cold.kind)),
      shadowCasters: 1,
      shadowMapSize: this.lanternLight.shadow.mapSize.x,
      adaptiveLevel: this.adaptiveLevel,
      embers,
      dust: DUST_COUNT,
      ambient: {
        type: 'HemisphereLight',
        intensity: this.hemi.intensity,
        baseIntensity: AMBIENT_CONFIG.intensity,
        sky: this.hemi.color.getHex(),
        tint: this.depthMood.ambientTint,
        scale: this.depthMood.ambientScale,
        mood: { ...this.depthMood },
        ground: AMBIENT_CONFIG.ground,
      },
      torch: {
        x: Number(torch.x.toFixed(4)),
        y: torch.y,
        z: Number(torch.z.toFixed(4)),
        intensity: Number(this.lanternLight.intensity.toFixed(3)),
        baseIntensity: TORCH_CONFIG.intensity,
        color: TORCH_CONFIG.color,
        distance: TORCH_CONFIG.distance,
        decay: TORCH_CONFIG.decay,
        castsShadow: this.lanternLight.castShadow,
        attached: this.torchAttached,
        tier: this.torchTier,
        power: Number((1 + this.torchTier * 0.16).toFixed(3)),
      },
      fog: false,
      bloom: false,
    };
  }
}
