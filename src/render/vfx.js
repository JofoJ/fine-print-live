import * as THREE from 'three';
import { RNG } from '../core/rng.js';
import { ITEMS } from '../game/content/index.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { recordById } from '../game/items.js';
import { skillColor, typeColor } from './fieldView.js';
import { requireIsHidden } from './hidden.js';
import { PARTNERS } from './hud/combatNumbers.js';
import { ParticleCloud } from './particles.js';

const TAU = Math.PI * 2;
const SPARK_CAPACITY = 192;
const COIN_CAPACITY = 48;
const ITEM_CAPACITY = 24;
/** The glow of an item on the floor, by how it is used. */
const ITEM_COLORS = { restorative: 0xff8f7a, gadget: 0x7ad7ff, placed: 0xffd27a, video: 0xc79bff };
const SWEEP_SECONDS = 0.2;
const SWEEP_OPACITY = 0.62;
const STRIKE_TILT = 0.5;
// The ring round a caster who used a skill on themselves: longer, as it is all there is to see.
const SELF_SECONDS = 0.5;
const SELF_COLOR = '#7ee08a';
const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** A flat band `half` radians to each side of +z, between two distances from the middle. */
function arcGeometry(half, inner, outer) {
  const segments = 22;
  const positions = [];
  const indices = [];
  for (let i = 0; i <= segments; i += 1) {
    const angle = -half + (i / segments) * half * 2;
    const s = Math.sin(angle);
    const c = Math.cos(angle);
    positions.push(s * inner, 0, c * inner, s * outer, 0, c * outer);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * The band that shows what a skill covers when it lands around its caster, or on
 * the caster alone, or null for one that lands elsewhere or later.
 */
function sweepGeometry({ kind, range, arcHalf, radius }, hits = 'foes') {
  if (kind === 'arc' || kind === 'cone') return arcGeometry(arcHalf, 0.42, range);
  if (kind === 'self') return arcGeometry(Math.PI, 0.45, 0.85); // round the caster's feet
  const round = kind === 'leap' || (kind === 'circle' && range === 0);
  // One for the caster's own side is a thin line: the broad band is for what hurts.
  return round ? arcGeometry(Math.PI, radius * (hits === 'allies' ? 0.92 : 0.55), radius) : null;
}

/**
 * Combat and pickup presentation: sword arcs, spark bursts, persistent
 * bone/wood/goo debris, and instanced coin/item meshes. Pools are fixed-size
 * ring buffers so repeated kills never grow entity counts without bound.
 */
export class VfxSystem {
  /** `isHidden` tells whether a point { x, z } is in a room nobody has seen. */
  constructor({
    scene,
    materials,
    textures,
    combat,
    pickups,
    game,
    events,
    seed = 'vfx',
    isHidden,
  }) {
    this.isHidden = requireIsHidden(isHidden, 'VfxSystem');
    this.scene = scene;
    this.materials = materials;
    this.textures = textures;
    this.combat = combat;
    this.pickups = pickups;
    this.game = game;
    this.rng = new RNG(seed);
    this.time = 0;
    this.landings = new Map(); // where each delayed zone is going to land, by its id

    this.#buildArc();
    this.#buildSparks();
    this.#buildDebrisPools();
    this.#buildPickupViews();
    this.#bindEvents(events);
  }

  #buildArc() {
    const geometry = arcGeometry(Math.PI * 0.48, 0.42, 1.62);
    this.arcMaterial = new THREE.MeshBasicMaterial({
      color: 0xffe8bd,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.arc = new THREE.Mesh(geometry, this.arcMaterial);
    this.arc.name = 'SwordArc';
    this.arc.visible = false;
    this.arc.frustumCulled = false;
    this.arc.renderOrder = 8;
    this.scene.add(this.arc);

    this.arcGeometries = new Map(); // kind of weapon and step -> geometry
    this.sweepGeometries = new Map(); // skill id -> geometry or null
    this.sweeps = new Map(); // contestant id -> the band of the skill it uses, as #sweepOf makes it

    // Short-lived warm flame trail for torch sweeps on attacks and dodge rolls.
    this.torchTrailMaterial = new THREE.MeshBasicMaterial({
      color: 0xff8a2a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.torchTrail = new THREE.Mesh(geometry, this.torchTrailMaterial);
    this.torchTrail.name = 'TorchSweepTrail';
    this.torchTrail.visible = false;
    this.torchTrail.frustumCulled = false;
    this.torchTrail.renderOrder = 8;
    this.scene.add(this.torchTrail);
    this.torchTrailTime = 0;
    this.torchTrailDuration = 0.22;
    this.torchTrailFacing = 0;
  }

  #buildSparks() {
    this.sparkCloud = new ParticleCloud({
      texture: this.textures.glint,
      max: SPARK_CAPACITY,
      blending: THREE.AdditiveBlending,
      renderOrder: 9,
      name: 'SparkCloud',
    });
    this.scene.add(this.sparkCloud.points);
    this.sparkCloud.clear();
    this.sparks = Array.from({ length: SPARK_CAPACITY }, () => ({ active: false }));
    this.sparkCursor = 0;
    this.activeSparks = 0;
  }

  #buildDebrisPools() {
    const definitions = {
      bone: {
        geometry: new THREE.BoxGeometry(0.16, 0.06, 0.085),
        material: this.materials.get('bone'),
        capacity: 64,
        floorY: 0.035,
        flatScale: 1,
      },
      paper: {
        geometry: new THREE.BoxGeometry(0.2, 0.012, 0.26),
        material: this.materials.get('officeTrim'),
        capacity: 72,
        floorY: 0.02,
        flatScale: 1,
      },
      wood: {
        geometry: new THREE.BoxGeometry(0.2, 0.055, 0.075),
        material: this.materials.get('wood'),
        capacity: 64,
        floorY: 0.035,
        flatScale: 1,
      },
      goo: {
        geometry: new THREE.SphereGeometry(0.11, 7, 5),
        material: this.materials.get('goo'),
        capacity: 56,
        floorY: 0.055,
        flatScale: 0.55,
      },
    };
    this.debrisPools = {};
    for (const [type, definition] of Object.entries(definitions)) {
      const mesh = new THREE.InstancedMesh(definition.geometry, definition.material, definition.capacity);
      mesh.name = `Debris:${type}`;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < definition.capacity; i += 1) mesh.setMatrixAt(i, ZERO_MATRIX);
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
      this.debrisPools[type] = {
        type,
        mesh,
        capacity: definition.capacity,
        floorY: definition.floorY,
        flatScale: definition.flatScale,
        items: Array.from({ length: definition.capacity }, () => ({ active: false })),
        cursor: 0,
        active: 0,
        dummy: new THREE.Object3D(),
      };
    }
  }

  #buildPickupViews() {
    this.coinMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.115, 0.115, 0.035, 10).rotateX(Math.PI / 2),
      this.materials.get('gold'),
      COIN_CAPACITY,
    );
    this.coinMesh.name = 'CoinInstances';
    this.coinMesh.frustumCulled = false;
    this.coinMesh.castShadow = false;
    this.coinMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < COIN_CAPACITY; i += 1) this.coinMesh.setMatrixAt(i, ZERO_MATRIX);
    this.coinMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.coinMesh);

    // An item: a small case with a lid of light, coloured by how it is used.
    this.itemCaseMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.26, 0.16, 0.2), this.materials.get('wood'), ITEM_CAPACITY,
    );
    this.itemGlowMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.22, 0.07, 0.16), new THREE.MeshBasicMaterial({ color: 0xffffff }), ITEM_CAPACITY,
    );
    this.itemCaseMesh.name = 'ItemCases';
    this.itemGlowMesh.name = 'ItemGlows';
    this.itemColor = new THREE.Color();
    for (const mesh of [this.itemCaseMesh, this.itemGlowMesh]) {
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < ITEM_CAPACITY; i += 1) mesh.setMatrixAt(i, ZERO_MATRIX);
      mesh.instanceMatrix.needsUpdate = true;
      this.scene.add(mesh);
    }
    for (let i = 0; i < ITEM_CAPACITY; i += 1) this.itemGlowMesh.setColorAt(i, this.itemColor);
    this.pickupDummy = new THREE.Object3D();

    // The floor key: a bright gold key with a soft glint so it reads across the room.
    this.keyGroup = new THREE.Group();
    this.keyGroup.name = 'FloorKey';
    const gold = this.materials.get('gold');
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 6, 12), gold);
    ring.position.y = 0.1;
    this.keyGroup.add(ring);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.36, 0.055), gold);
    shaft.position.y = -0.16;
    this.keyGroup.add(shaft);
    for (const [y, length] of [[-0.3, 0.14], [-0.21, 0.1]]) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(length, 0.06, 0.055), gold);
      tooth.position.set(length / 2, y, 0);
      this.keyGroup.add(tooth);
    }
    const keyGlowMaterial = this.materials.getSprite('glint').clone();
    keyGlowMaterial.color.set(0xffd27a);
    keyGlowMaterial.opacity = 0.5;
    const keyGlow = new THREE.Sprite(keyGlowMaterial);
    keyGlow.scale.set(1.05, 1.05, 1);
    keyGlow.position.set(0, 0.02, -0.02);
    keyGlow.renderOrder = 5;
    this.keyGroup.add(keyGlow);
    this.keyGroup.visible = false;
    this.scene.add(this.keyGroup);
  }

  #bindEvents(events) {
    if (!events) return;
    events.on('hit', (hit) => {
      this.spawnSparks(hit.x, 1.0, hit.z, {
        count: hit.dot ? 3 : hit.heavy ? 18 : 10,
        dirX: hit.dirX ?? 0,
        dirZ: hit.dirZ ?? 0,
        heavy: Boolean(hit.heavy),
      });
    });
    events.on('projectileBurst', ({ x, z }) => this.spawnSparks(x, 0.9, z, { count: 18, heavy: true }));
    events.on('zoneSpawned', ({ id, x, z, delay, follows }) => {
      if (delay > 0) this.landings.set(id, this.game.contestants.find((entry) => entry.id === follows)?.body ?? { x, z });
    });
    events.on('zoneEnded', ({ id }) => {
      const landing = this.landings.get(id);
      if (landing) this.spawnSparks(landing.x, 0.3, landing.z, { count: 18, heavy: true });
      this.landings.delete(id);
    });
    events.on('blink', ({ fromX, fromZ, x, z }) => {
      this.#spawnTorchEmbers(fromX, fromZ, 14);
      this.#spawnTorchEmbers(x, z, 14);
    });
    events.on('torchSweep', (sweep) => {
      this.#spawnTorchEmbers(sweep.x, sweep.z, sweep.source === 'dodge' ? 10 : 7);
      // The trail is drawn on the local contestant; others only throw embers.
      if (sweep.id !== this.game.localId) return;
      this.torchTrailTime = this.torchTrailDuration;
      this.torchTrailFacing = sweep.facing;
    });
    events.on('kill', (kill) => {
      const kind = kill.kind ?? 'dummy';
      const isBoss = kind === 'bone-colossus' || kind === 'flood-warden' || kind === 'forge-tyrant';
      if (LIVE_MONSTERS[kind]) {
        this.spawnDebris('paper', kill.x, kill.z, LIVE_MONSTERS[kind].boss ? 22 : 9);
        return;
      }
      if (isBoss) {
        this.spawnDebris('bone', kill.x, kill.z, 10);
        this.spawnDebris('goo', kill.x, kill.z, 6);
        return;
      }
      if (kind === 'dummy') {
        this.spawnDebris('wood', kill.x, kill.z, 7);
      } else if (kind === 'skeleton') {
        this.spawnDebris('bone', kill.x, kill.z, 9);
      } else if (kind === 'rat') {
        this.spawnDebris('bone', kill.x, kill.z, 4);
        this.spawnDebris('goo', kill.x, kill.z, 3);
      } else if (kind === 'slime') {
        this.spawnDebris('goo', kill.x, kill.z, 9);
      } else {
        this.spawnDebris('bone', kill.x, kill.z, 6);
      }
    });
  }

  /** Clear transient floor effects when a floor is torn down. */
  resetFloor() {
    for (const pool of Object.values(this.debrisPools)) {
      for (let i = 0; i < pool.capacity; i += 1) {
        pool.items[i].active = false;
        pool.mesh.setMatrixAt(i, ZERO_MATRIX);
      }
      pool.active = 0;
      pool.cursor = 0;
      pool.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const spark of this.sparks) spark.active = false;
    this.sparkCursor = 0;
    this.activeSparks = 0;
    this.sparkCloud.clear();
    this.torchTrailTime = 0;
    this.torchTrail.visible = false;
    this.arc.visible = false;
    this.landings.clear();
    for (const sweep of this.sweeps.values()) Object.assign(sweep, { time: 0 }).mesh.visible = false;
    this.#updatePickupViews();
  }

  spawnSparks(x, y, z, { count = 10, dirX = 0, dirZ = 0, heavy = false, color = null } = {}) {
    const tint = color && new THREE.Color(color);
    for (let n = 0; n < count; n += 1) {
      const spark = this.sparks[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % SPARK_CAPACITY;
      const angle = this.rng.float(0, TAU);
      const speed = this.rng.float(1.2, 4.2) * (heavy ? 1.25 : 1);
      const life = this.rng.float(0.25, 0.55);
      spark.active = true;
      spark.x = x + this.rng.float(-0.12, 0.12);
      spark.y = y + this.rng.float(-0.18, 0.18);
      spark.z = z + this.rng.float(-0.12, 0.12);
      spark.vx = Math.cos(angle) * speed + dirX * 1.8;
      spark.vz = Math.sin(angle) * speed + dirZ * 1.8;
      spark.vy = this.rng.float(1.2, 4.5);
      spark.life = life;
      spark.maxLife = life;
      spark.size = this.rng.float(0.045, 0.095) * (heavy ? 1.2 : 1);
      spark.r = tint ? tint.r : 1;
      spark.g = tint ? tint.g : this.rng.float(0.62, 0.9);
      spark.b = tint ? tint.b : this.rng.float(0.18, 0.45);
    }
  }

  #spawnTorchEmbers(x, z, count = 7) {
    for (let n = 0; n < count; n += 1) {
      const spark = this.sparks[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % SPARK_CAPACITY;
      const angle = this.rng.float(0, TAU);
      const speed = this.rng.float(0.7, 2.4);
      const life = this.rng.float(0.3, 0.62);
      spark.active = true;
      spark.x = x + this.rng.float(-0.16, 0.16);
      spark.y = 1.05 + this.rng.float(-0.1, 0.2);
      spark.z = z + this.rng.float(-0.16, 0.16);
      spark.vx = Math.cos(angle) * speed;
      spark.vz = Math.sin(angle) * speed;
      spark.vy = this.rng.float(1.0, 2.8);
      spark.life = life;
      spark.maxLife = life;
      spark.size = this.rng.float(0.045, 0.085);
      spark.r = 1;
      spark.g = this.rng.float(0.38, 0.62);
      spark.b = this.rng.float(0.08, 0.2);
    }
  }

  spawnDebris(type, x, z, count = 6) {
    const pool = this.debrisPools[type] ?? this.debrisPools.bone;
    const amount = Math.max(0, Math.floor(Number(count) || 0));
    for (let n = 0; n < amount; n += 1) {
      const slot = pool.cursor;
      pool.cursor = (pool.cursor + 1) % pool.capacity;
      const item = pool.items[slot];
      const angle = this.rng.float(0, TAU);
      const speed = this.rng.float(0.8, 2.7);
      const life = this.rng.float(15, 25);
      item.active = true;
      item.x = x + this.rng.float(-0.18, 0.18);
      item.y = this.rng.float(0.45, 0.85);
      item.z = z + this.rng.float(-0.18, 0.18);
      item.vx = Math.cos(angle) * speed;
      item.vz = Math.sin(angle) * speed;
      item.vy = this.rng.float(2.2, 4.6);
      item.life = life;
      item.maxLife = life;
      item.rotX = this.rng.float(0, TAU);
      item.rotY = this.rng.float(0, TAU);
      item.rotZ = this.rng.float(0, TAU);
      item.spinX = this.rng.float(-6, 6);
      item.spinY = this.rng.float(-6, 6);
      item.spinZ = this.rng.float(-6, 6);
      item.size = this.rng.float(0.72, 1.35);
      item.settled = false;
    }
  }

  #updateArc(body) {
    const attack = body?.attack;
    // What is thrown is seen in the air instead.
    if (!attack || attack.record.shape.kind !== 'arc') {
      this.arc.visible = false;
      return;
    }
    const definition = attack.record;
    const local = (attack.time - definition.windup) / definition.active;
    if (local <= 0 || local >= 1.2) {
      this.arc.visible = false;
      return;
    }
    const opacity = Math.sin(Math.PI * clamp(local, 0, 1));
    if (opacity <= 0.015) {
      this.arc.visible = false;
      return;
    }
    this.arc.visible = true;
    this.arc.geometry = this.#arcGeometryFor(definition);
    this.arc.position.set(body.x, 0.92, body.z);
    this.arc.rotation.y = attack.facing;
    this.arcMaterial.opacity = opacity * (attack.step === 2 ? 0.95 : 0.82);
    this.arcMaterial.color.set(typeColor(definition.effects[0].type));
  }

  /** As wide and as long as the swing itself. */
  #arcGeometryFor({ swing, step, shape }) {
    const key = `${swing} ${step}`;
    if (!this.arcGeometries.has(key)) this.arcGeometries.set(key, sweepGeometry(shape));
    return this.arcGeometries.get(key);
  }

  #sweepGeometryFor(skillId) {
    if (!this.sweepGeometries.has(skillId)) {
      this.sweepGeometries.set(skillId, sweepGeometry(recordById(skillId).shape, recordById(skillId).hits));
    }
    return this.sweepGeometries.get(skillId);
  }

  /** The same band as a swing's for a skill, as wide and as long as what the skill covers. */
  #sweepOf(id) {
    if (!this.sweeps.has(id)) {
      const mesh = new THREE.Mesh(this.arc.geometry, this.arcMaterial.clone());
      mesh.name = 'SkillSweep';
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 8;
      this.scene.add(mesh);
      // `cast` is the one last looked at, so that each of its landings is drawn once.
      this.sweeps.set(id, { mesh, time: 0, seconds: SWEEP_SECONDS, cast: null, strikes: 0 });
    }
    return this.sweeps.get(id);
  }

  /** Show what a contestant's skill covered, from each step it landed on; a leap once it is down. A partner's is fainter. */
  #updateSweep(step, contestant) {
    const { id: contestantId, body, cast } = contestant;
    const sweep = this.#sweepOf(contestantId);
    const { mesh } = sweep;
    sweep.time = Math.max(0, sweep.time - step);
    const strikes = cast?.strikes ?? 0;
    if (cast?.resolved && !cast.leap && (cast !== sweep.cast || strikes !== sweep.strikes)) {
      Object.assign(sweep, { cast, strikes });
      const id = cast.itemId ?? cast.skillId;
      const geometry = this.#sweepGeometryFor(id);
      if (geometry) {
        sweep.seconds = recordById(id).shape.kind === 'self' ? SELF_SECONDS : SWEEP_SECONDS;
        sweep.time = sweep.seconds;
        mesh.geometry = geometry;
        mesh.position.set(body.x, 0.08, body.z);
        // Strikes are cut from one side and then the other, so that two read as two.
        mesh.rotation.y = cast.facing + (strikes ? (strikes % 2 ? -1 : 1) * STRIKE_TILT : 0);
        // What is for the caster alone, and of no class, has no damage or status to take a color from.
        const own = recordById(id).shape.kind === 'self' && !recordById(id).cls;
        mesh.material.color.set(own ? SELF_COLOR : skillColor(id));
      }
    }
    const isPartner = contestantId !== this.game.localId;
    mesh.visible = sweep.time > 0 && !(isPartner && this.isHidden(mesh.position));
    const left = sweep.time / sweep.seconds;
    mesh.material.opacity = SWEEP_OPACITY * (isPartner ? PARTNERS : 1) * left;
    // It opens outward as it fades.
    const scale = 1 - 0.35 * left ** 2;
    mesh.scale.set(scale, 1, scale);
  }

  #updateTorchTrail(step, body) {
    if (this.torchTrailTime <= 0) {
      this.torchTrail.visible = false;
      return;
    }
    this.torchTrailTime = Math.max(0, this.torchTrailTime - step);
    const t = this.torchTrailTime / this.torchTrailDuration;
    if (t <= 0 || !body) {
      this.torchTrail.visible = false;
      return;
    }
    this.torchTrail.visible = true;
    this.torchTrail.position.set(body.x, 0.86, body.z);
    this.torchTrail.rotation.y = this.torchTrailFacing + (1 - t) * 0.9;
    const scale = 0.7 + 0.2 * (1 - t);
    this.torchTrail.scale.set(scale, 1, scale);
    this.torchTrailMaterial.opacity = t * 0.58;
  }

  #updateSparks(step) {
    let active = 0;
    for (let i = 0; i < SPARK_CAPACITY; i += 1) {
      const spark = this.sparks[i];
      if (!spark.active) {
        this.sparkCloud.write(i, 0, -100, 0, 0, 0, 0, 0, 0);
        continue;
      }
      spark.life -= step;
      if (spark.life <= 0) {
        spark.active = false;
        this.sparkCloud.write(i, 0, -100, 0, 0, 0, 0, 0, 0);
        continue;
      }
      active += 1;
      spark.vy -= 9.8 * step;
      spark.x += spark.vx * step;
      spark.y += spark.vy * step;
      spark.z += spark.vz * step;
      if (spark.y < 0.04) {
        spark.y = 0.04;
        spark.vy = -spark.vy * 0.35;
        spark.vx *= 0.6;
        spark.vz *= 0.6;
        if (Math.abs(spark.vy) < 0.3) spark.active = false;
      }
      const alpha = this.isHidden(spark) ? 0 : Math.pow(Math.max(0, spark.life / spark.maxLife), 0.7);
      this.sparkCloud.write(i, spark.x, spark.y, spark.z, spark.size, spark.r, spark.g, spark.b, alpha);
    }
    this.activeSparks = active;
    this.sparkCloud.commit();
  }

  #updateDebris(step) {
    for (const pool of Object.values(this.debrisPools)) {
      let active = 0;
      let dirty = false;
      for (let i = 0; i < pool.capacity; i += 1) {
        const item = pool.items[i];
        if (!item.active) continue;
        item.life -= step;
        if (item.life <= 0) {
          item.active = false;
          pool.mesh.setMatrixAt(i, ZERO_MATRIX);
          dirty = true;
          continue;
        }
        active += 1;
        if (!item.settled) {
          item.vy -= 12 * step;
          item.x += item.vx * step;
          item.z += item.vz * step;
          item.y += item.vy * step;
          item.rotX += item.spinX * step;
          item.rotY += item.spinY * step;
          item.rotZ += item.spinZ * step;
          if (item.y <= pool.floorY) {
            item.y = pool.floorY;
            if (Math.abs(item.vy) > 0.9) {
              item.vy = -item.vy * 0.32;
              item.vx *= 0.6;
              item.vz *= 0.6;
              item.spinX *= 0.6;
              item.spinY *= 0.6;
              item.spinZ *= 0.6;
            } else {
              item.settled = true;
              item.vy = 0;
              item.vx = 0;
              item.vz = 0;
            }
          }
        }
        const scale = item.size * (item.life < 1 ? Math.max(0.001, item.life) : 1);
        pool.dummy.position.set(item.x, item.y, item.z);
        pool.dummy.rotation.set(item.rotX, item.rotY, item.rotZ);
        pool.dummy.scale.set(scale, scale * pool.flatScale, scale);
        pool.dummy.updateMatrix();
        pool.mesh.setMatrixAt(i, this.isHidden(item) ? ZERO_MATRIX : pool.dummy.matrix);
        dirty = true;
      }
      pool.active = active;
      if (dirty) pool.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  #updatePickupViews() {
    if (!this.pickups) return;
    const dummy = this.pickupDummy;

    if (this.pickups.key) {
      const key = this.pickups.key;
      this.keyGroup.visible = !this.isHidden(key);
      this.keyGroup.position.set(key.x, 0.3 + 0.07 * Math.sin(key.age * 4 + key.bob), key.z);
      this.keyGroup.rotation.y = key.spin;
    } else {
      this.keyGroup.visible = false;
    }

    for (let i = 0; i < COIN_CAPACITY; i += 1) {
      const coin = this.pickups.coins[i];
      if (!coin || this.isHidden(coin)) {
        this.coinMesh.setMatrixAt(i, ZERO_MATRIX);
        continue;
      }
      dummy.position.set(coin.x, coin.y, coin.z);
      dummy.rotation.set(0, coin.spin, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      this.coinMesh.setMatrixAt(i, dummy.matrix);
    }
    this.coinMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < ITEM_CAPACITY; i += 1) {
      const item = this.pickups.items[i];
      if (!item || this.isHidden(item)) {
        this.itemCaseMesh.setMatrixAt(i, ZERO_MATRIX);
        this.itemGlowMesh.setMatrixAt(i, ZERO_MATRIX);
        continue;
      }
      const lift = item.y + 0.1 + 0.04 * Math.sin(item.age * 3 + item.bob);
      dummy.rotation.set(0, item.age * 1.1 + item.bob, 0);
      dummy.scale.set(1, 1, 1);
      dummy.position.set(item.x, lift, item.z);
      dummy.updateMatrix();
      this.itemCaseMesh.setMatrixAt(i, dummy.matrix);
      dummy.position.y = lift + 0.11;
      dummy.updateMatrix();
      this.itemGlowMesh.setMatrixAt(i, dummy.matrix);
      this.itemGlowMesh.setColorAt(i, this.itemColor.set(ITEM_COLORS[ITEMS[item.itemId].use] ?? 0xffffff));
    }
    this.itemCaseMesh.instanceMatrix.needsUpdate = true;
    this.itemGlowMesh.instanceMatrix.needsUpdate = true;
    this.itemGlowMesh.instanceColor.needsUpdate = true;
  }

  update(dt, time) {
    const step = Math.max(0, Math.min(Number.isFinite(dt) ? dt : 0, 0.1));
    this.time = time;
    const contestant = this.game.local();
    const body = contestant?.body;
    this.#updateArc(body);
    for (const each of this.game.contestants) this.#updateSweep(step, each);
    for (const [id, { mesh }] of this.sweeps) if (!this.game.contestants.some((each) => each.id === id)) mesh.visible = false;
    this.#updateTorchTrail(step, body);
    this.#updateSparks(step);
    this.#updateDebris(step);
    this.#updatePickupViews();
  }

  getInfo() {
    const debris = {};
    let activeDebris = 0;
    let debrisCapacity = 0;
    for (const [type, pool] of Object.entries(this.debrisPools)) {
      debris[type] = { active: pool.active, capacity: pool.capacity };
      activeDebris += pool.active;
      debrisCapacity += pool.capacity;
    }
    return {
      arcVisible: this.arc.visible,
      sweepVisible: Boolean(this.sweeps.get(this.game.localId)?.mesh.visible),
      partnerSweeps: [...this.sweeps].filter(([id, { mesh }]) => id !== this.game.localId && mesh.visible).length,
      torchTrail: { active: this.torchTrail.visible, time: Number(this.torchTrailTime.toFixed(3)) },
      sparks: { active: this.activeSparks, capacity: SPARK_CAPACITY },
      debris,
      activeDebris,
      debrisCapacity,
      keyShown: Boolean(this.pickups?.key),
      coinsShown: Math.min(COIN_CAPACITY, this.pickups?.coins.length ?? 0),
      itemsShown: Math.min(ITEM_CAPACITY, this.pickups?.items.length ?? 0),
    };
  }
}
