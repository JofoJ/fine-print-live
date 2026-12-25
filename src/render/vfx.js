import * as THREE from 'three';
import { RNG } from '../core/rng.js';
import { ITEMS } from '../game/content/index.js';
import { LIVE_MONSTERS } from '../game/content/live/monsters.js';
import { recordById } from '../game/items.js';
import { skillColor, typeColor } from './fieldView.js';
import { requireIsHidden } from './hidden.js';
import { PARTNERS } from './hud/combatNumbers.js';
import { ClassFx } from './classFx.js';
import { ImpactFx } from './impactFx.js';
import { bandGeometry, lightSweep, sweepMaterial } from './sweepMaterial.js';

const TAU = Math.PI * 2;
const COIN_CAPACITY = 48;
const ITEM_CAPACITY = 24;
/** The glow of an item on the floor, by how it is used. */
const ITEM_COLORS = { restorative: 0xff8f7a, gadget: 0x7ad7ff, placed: 0xffd27a, video: 0xc79bff };
const SWEEP_SECONDS = 0.28;
const SWEEP_OPACITY = 0.95;
const STRIKE_TILT = 0.5;
/** The wake of a swing stays for this many times as long as the swing can land. */
const ARC_LINGERS = 1.9;
// The ring round a caster who used a skill on themselves: longer, as it is all there is to see.
const SELF_SECONDS = 0.5;
const SELF_COLOR = '#7ee08a';
const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * The band that shows what a skill covers when it lands around its caster, or on
 * the caster alone, or null for one that lands elsewhere or later.
 */
function sweepGeometry({ kind, range, arcHalf, radius }, hits = 'foes') {
  if (kind === 'arc' || kind === 'cone') return bandGeometry(arcHalf, 0.42, range);
  if (kind === 'self') return bandGeometry(Math.PI, 0.45, 0.85); // round the caster's feet
  const round = kind === 'leap' || (kind === 'circle' && range === 0);
  // One for the caster's own side is a thin line: the broad band is for what hurts.
  return round ? bandGeometry(Math.PI, radius * (hits === 'allies' ? 0.92 : 0.55), radius) : null;
}

/**
 * Combat and pickup presentation: sword arcs, impacts, persistent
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
    fields = null,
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

    this.#buildArc();
    this.impacts = new ImpactFx({ scene, game, events, fields, isHidden: this.isHidden, rng: this.rng });
    this.classFx = new ClassFx({ game, events, fields, recipes: this.impacts.recipes });
    this.#buildDebrisPools();
    this.#buildPickupViews();
    this.#bindEvents(events);
  }

  #buildArc() {
    this.arcs = new Map(); // contestant id -> the light of its swing
    this.arcGeometries = new Map(); // kind of weapon and step -> geometry
    this.sweepGeometries = new Map(); // skill id -> geometry or null
    this.sweeps = new Map(); // contestant id -> the band of the skill it uses, as #sweepOf makes it

    // The torch's own wake, on a dodge roll: a swing has its blade's.
    this.torchTrailMaterial = sweepMaterial();
    lightSweep(this.torchTrailMaterial, { color: typeColor('fire'), mode: 'slash' });
    this.torchTrail = new THREE.Mesh(bandGeometry(Math.PI * 0.48, 0.42, 1.62), this.torchTrailMaterial);
    this.torchTrail.name = 'TorchSweepTrail';
    this.torchTrail.visible = false;
    this.torchTrail.frustumCulled = false;
    this.torchTrail.renderOrder = 8;
    this.scene.add(this.torchTrail);
    this.torchTrailTime = 0;
    this.torchTrailDuration = 0.22;
    this.torchTrailFacing = 0;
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
    events.on('blink', ({ fromX, fromZ, x, z }) => {
      this.#spawnTorchEmbers(fromX, fromZ, 14);
      this.#spawnTorchEmbers(x, z, 14);
    });
    events.on('torchSweep', (sweep) => {
      this.#spawnTorchEmbers(sweep.x, sweep.z, sweep.source === 'dodge' ? 10 : 3);
      // The trail is drawn on the local contestant; others only throw embers.
      if (sweep.id !== this.game.localId || sweep.source !== 'dodge') return;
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
    this.impacts.resetFloor();
    this.classFx.resetFloor();
    this.torchTrailTime = 0;
    this.torchTrail.visible = false;
    for (const { mesh } of this.arcs.values()) mesh.visible = false;
    for (const sweep of this.sweeps.values()) Object.assign(sweep, { time: 0 }).mesh.visible = false;
    this.#updatePickupViews();
  }

  spawnSparks(x, y, z, options) {
    this.impacts.sparks(x, y, z, options);
  }

  #spawnTorchEmbers(x, z, count = 7) {
    this.impacts.recipes.embers(x, 1.05, z, count, '#ff9a3c');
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

  /** The wake of a swing, from the moment it can land until a little after. What is thrown is seen in the air instead. */
  #updateArc({ id, body }) {
    const attack = body.attack;
    const definition = attack?.record;
    const swung = definition?.shape.kind === 'arc' && body.alive;
    const local = swung ? (attack.time - definition.windup) / definition.active : 0;
    const shown = swung && local > 0 && local < ARC_LINGERS && !(id !== this.game.localId && this.isHidden(body));
    if (!shown) {
      if (this.arcs.has(id)) this.arcs.get(id).mesh.visible = false;
      return;
    }
    if (!this.arcs.has(id)) {
      const mesh = new THREE.Mesh(undefined, sweepMaterial());
      mesh.name = 'SwordArc';
      mesh.frustumCulled = false;
      mesh.renderOrder = 8;
      this.scene.add(mesh);
      this.arcs.set(id, { mesh });
    }
    const { mesh } = this.arcs.get(id);
    mesh.visible = true;
    mesh.geometry = this.#arcGeometryFor(definition);
    mesh.position.set(body.x, 0.92, body.z);
    mesh.rotation.y = attack.facing;
    const thrust = definition.swing === 'fists' || definition.swing === 'spear';
    const fading = 1 - Math.max(0, local - 1) / (ARC_LINGERS - 1);
    lightSweep(mesh.material, {
      color: typeColor(definition.effects[0].type), mode: thrust && !definition.heavy ? 'thrust' : 'slash', turn: attack.step === 1 ? 1 : -1,
      // A hit may hold the game still as it lands, so the edge is already well over by then.
      progress: 0.5 + local * 0.7, opacity: (definition.heavy ? 1 : 0.85) * fading * (id === this.game.localId ? 1 : PARTNERS),
    });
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
      const mesh = new THREE.Mesh(this.torchTrail.geometry, sweepMaterial());
      mesh.name = 'SkillSweep';
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4.7; // on the floor, so under the warnings and the mark round whoever is aimed at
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
        const { kind, arcHalf = Math.PI } = recordById(id).shape;
        sweep.slash = kind === 'arc';
        lightSweep(mesh.material, {
          color: own ? SELF_COLOR : skillColor(id), mode: sweep.slash ? 'slash' : 'blast', turn: strikes % 2 ? 1 : -1, breadth: arcHalf / Math.PI,
        });
      }
    }
    const isPartner = contestantId !== this.game.localId;
    mesh.visible = sweep.time > 0 && !(isPartner && this.isHidden(mesh.position));
    const left = sweep.time / sweep.seconds;
    lightSweep(mesh.material, {
      progress: (1 - left) * (sweep.slash ? 1.7 : 1), opacity: SWEEP_OPACITY * (isPartner ? PARTNERS : 1) * Math.min(1, left * 2),
    });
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
    this.torchTrail.rotation.y = this.torchTrailFacing;
    this.torchTrail.scale.set(0.8, 1, 0.8);
    lightSweep(this.torchTrailMaterial, { progress: (1 - t) * 1.6, opacity: t * 0.7 });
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
    for (const each of this.game.contestants) this.#updateArc(each);
    for (const [id, { mesh }] of this.arcs) if (!this.game.contestants.some((each) => each.id === id)) mesh.visible = false;
    for (const each of this.game.contestants) this.#updateSweep(step, each);
    for (const [id, { mesh }] of this.sweeps) if (!this.game.contestants.some((each) => each.id === id)) mesh.visible = false;
    this.#updateTorchTrail(step, body);
    this.classFx.update(step);
    this.impacts.update(step);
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
      arcVisible: Boolean(this.arcs.get(this.game.localId)?.mesh.visible),
      sweepVisible: Boolean(this.sweeps.get(this.game.localId)?.mesh.visible),
      partnerSweeps: [...this.sweeps].filter(([id, { mesh }]) => id !== this.game.localId && mesh.visible).length,
      torchTrail: { active: this.torchTrail.visible, time: Number(this.torchTrailTime.toFixed(3)) },
      sparks: this.impacts.getInfo(),
      debris,
      activeDebris,
      debrisCapacity,
      keyShown: Boolean(this.pickups?.key),
      coinsShown: Math.min(COIN_CAPACITY, this.pickups?.coins.length ?? 0),
      itemsShown: Math.min(ITEM_CAPACITY, this.pickups?.items.length ?? 0),
    };
  }
}
