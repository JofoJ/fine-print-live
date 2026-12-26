import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fullLook } from '../game/looks.js';
import { buildGarb, buildSash, buildWeapon } from './contestantKit.js';
import { buildParts } from './contestantParts.js';

const TAU = Math.PI * 2;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function clamp01(value) {
  return Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
}

function makeMesh(geometry, material, {
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = [1, 1, 1],
  name = '',
  castShadow = false,
} = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  if (name) mesh.name = name;
  return mesh;
}

function addBox(parent, material, size, position, options = {}) {
  const mesh = makeMesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material, { ...options, position });
  parent.add(mesh);
  return mesh;
}

function addSphere(parent, material, radius, position, options = {}) {
  const mesh = makeMesh(
    new THREE.SphereGeometry(radius, options.widthSegments ?? 9, options.heightSegments ?? 7),
    material,
    { ...options, position },
  );
  parent.add(mesh);
  return mesh;
}

/** Tapered cylinder between two local points. */
function addLimb(parent, material, start, end, radiusStart, radiusEnd, radialSegments = 8) {
  const from = new THREE.Vector3(start[0], start[1], start[2]);
  const to = new THREE.Vector3(end[0], end[1], end[2]);
  const direction = to.clone().sub(from);
  const length = direction.length();
  const mesh = makeMesh(
    new THREE.CylinderGeometry(radiusEnd, radiusStart, length, radialSegments),
    material,
  );
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(Y_AXIS, direction.normalize());
  parent.add(mesh);
  return mesh;
}

/** Each build's scale. The height goes with the middle one. */
const BUILDS = [[0.9, 1.06, 0.9], [1.2, 0.97, 1.2], [1.18, 1, 1], [0.86, 0.86, 0.86]];
const HEIGHT = 1.64;
/** A head a little large for its body: faces, hair and hats are what tell contestants apart from above. */
const HEAD_SCALE = 1.14;
/** How high a leap is drawn at its middle. */
const LEAP_HEIGHT = 1;
const PARTS = ['build', 'hair', 'hat', 'top', 'legs', 'extra', 'race'];

/** The kinds of weapon that go straight out; the rest swing. */
const THRUSTS = ['fists', 'spear', 'ranged', 'scatter'];
/** These are swung with the whole body. */
const WEIGHTY = ['heavy', 'quake'];

/** `update()` turns the cloak and the mantle by this much, as it did the seven-sided ones they were made for. */
const CLOAK_TURN = Math.PI / 7;

/** Stands where a limb stands, so that one part can have pieces on several limbs. */
class LimbMount extends THREE.Group {
  constructor(limb) {
    super();
    this.limb = limb;
  }

  updateMatrix() {
    this.limb.updateMatrix();
    this.matrix.copy(this.limb.matrix);
    this.matrixWorldNeedsUpdate = true;
  }
}

/** One geometry out of several, without the texture coordinates: a part's colors are plain. */
function mergePieces(pieces) {
  const plain = pieces.map((piece) => {
    const geometry = piece.index ? piece.toNonIndexed() : piece;
    geometry.deleteAttribute('uv');
    return geometry;
  });
  return mergeGeometries(plain, false);
}

/** All that `wear` goes by: the class for the garb, the second for the sash, and the attack for the weapon. */
export const kitKey = ({ sheet, derived: { attack } }) => `${sheet.cls} ${sheet.second} ${attack.weapon} ${attack.kind} ${attack.type}`;

/**
 * A contestant, built from its look and race. Local +Z is forward, +X is the
 * sword side. All animation is code-driven so gameplay state can pose it
 * directly. The limbs, the sword and the torch are made once; what is worn on
 * them is made again for each appearance.
 */
export class ContestantRig {
  constructor(materials, { look = null, race = null } = {}) {
    this.materials = materials;
    this.walkPhase = 0;
    this.facing = 0.22;
    this.time = 0;
    this.lastAction = 'idle';

    const mat = {
      iron: materials.get('iron'),
      steel: materials.get('steel'),
      leatherDark: materials.get('leatherDark'),
      wood: materials.get('wood'),
      blade: materials.get('blade'),
      gold: materials.get('gold'),
    };
    this.materialsByPart = mat;

    this.group = new THREE.Group();
    this.group.name = 'Contestant';

    // Roll pivot sits at hip height so a dodge roll can tumble the whole body.
    this.rollPivot = new THREE.Group();
    this.rollPivot.position.y = 0.62;
    this.group.add(this.rollPivot);

    this.body = new THREE.Group();
    this.body.position.y = -0.62;
    this.rollPivot.add(this.body);

    this.leftLeg = this.#addLimbGroup([-0.14, 0.62, 0]);
    this.rightLeg = this.#addLimbGroup([0.14, 0.62, 0]);
    this.head = this.#addLimbGroup([0, 1.14, 0]);
    this.head.scale.setScalar(HEAD_SCALE);
    this.#buildTorchArm();
    this.#buildSwordArm();

    this.parts = {};
    for (const name of PARTS) {
      this.parts[name] = new THREE.Group();
      this.parts[name].name = name;
      this.body.add(this.parts[name]);
    }
    this.#buildCloak();
    this.float = new THREE.Group(); // what hangs in the air by its wearer
    this.body.add(this.float);
    this.kit = { key: null, meshes: [] };
    this.weaponKind = 'blade';
    this.worn = { geometries: [], materials: new Map() };
    this.setAppearance({ look, race });

    this.update(0, 0, { speed: 0, action: 'idle', facing: this.facing });
  }

  #addLimbGroup(position) {
    const limb = new THREE.Group();
    limb.position.set(...position);
    this.body.add(limb);
    return limb;
  }

  /**
   * The cape hangs from its top edge. `update()` turns the cloak as a thing
   * held at its middle, which would swing the hem forward through the legs, so
   * it hangs in a mirror: every turn comes out the other way, hem to the back.
   */
  #buildCloak() {
    this.cloakMirror = new THREE.Group();
    this.cloakMirror.scale.z = -1;
    this.cloak = new THREE.Group();
    this.cloak.position.set(0, 1.09, 0.03);
    this.mantle = new THREE.Group();
    this.mantle.position.set(0, 1.09, 0);
    this.cloakMirror.add(this.cloak, this.mantle);
    this.parts.extra.add(this.cloakMirror);
  }

  /** Draw the whole of it larger or smaller than it is. */
  resize(size) {
    this.group.scale.set(...BUILDS[this.look.body]).multiplyScalar(size);
  }

  /** Build the model again for a look and a race. The pose and the limbs stay as they are. */
  setAppearance({ look = null, race = null } = {}) {
    this.#dropKit(); // Part of it may hang from the cloak; `wear` puts it back.
    this.#removeWorn();
    this.look = fullLook(look ?? { body: 0, color: 0 });
    this.race = race;
    const scale = BUILDS[this.look.body];
    this.group.scale.set(...scale);
    this.height = HEIGHT * scale[1];

    const mounts = new Map();
    const mountFor = (part, limb) => {
      if (limb === 'body') return this.parts[part];
      if (limb === 'cloak' || limb === 'mantle') return this[limb];
      const key = `${part} ${limb}`;
      if (!mounts.has(key)) {
        mounts.set(key, new LimbMount(this[limb]));
        this.parts[part].add(mounts.get(key));
      }
      return mounts.get(key);
    };
    buildParts(this.look, this.race, (part, limb, hex, pieces, options) => {
      mountFor(part, limb).add(this.#makeWorn(limb, hex, pieces, options));
    });
  }

  /**
   * Put on what a contestant's sheet gives it: the weapon it attacks with and the marks of
   * its class. Built again only when either has changed, so it can be called each frame.
   */
  wear({ sheet, derived }) {
    const { attack } = derived;
    const key = kitKey({ sheet, derived });
    if (key === this.kit.key) return;
    this.#dropKit();
    this.kit.key = key;
    for (const piece of [...this.sword.children]) {
      if (piece === this.swordTip) continue;
      piece.geometry?.dispose();
      this.sword.remove(piece);
    }
    const add = (limb, hex, pieces, { glow = false, castShadow = false } = {}) => {
      const material = new THREE.MeshStandardMaterial({
        color: hex, roughness: 0.55, metalness: 0.1, ...(glow && { emissive: hex, emissiveIntensity: 0.75 }),
      });
      const geometry = mergePieces(pieces);
      if (limb === 'cloak') geometry.rotateY(Math.PI - CLOAK_TURN);
      const mesh = makeMesh(geometry, material, { castShadow });
      this[limb].add(mesh);
      this.kit.meshes.push(mesh);
    };
    this.swordTip.position.set(0, buildWeapon(attack, add), 0);
    this.weaponKind = attack.kind;
    buildGarb(sheet.cls, add);
    buildSash(sheet.second, add);
  }

  #dropKit() {
    for (const mesh of this.kit.meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.kit = { key: null, meshes: [] };
  }

  #makeWorn(limb, hex, pieces, { castShadow = false } = {}) {
    const geometry = mergePieces(pieces);
    // Half a turn answers the mirror: a cape is the same on both sides.
    if (limb === 'cloak' || limb === 'mantle') geometry.rotateY(Math.PI - CLOAK_TURN);
    // The mesh stands at the middle of its own pieces.
    geometry.computeBoundingBox();
    const middle = geometry.boundingBox.getCenter(new THREE.Vector3());
    geometry.translate(-middle.x, -middle.y, -middle.z);
    this.worn.geometries.push(geometry);
    return makeMesh(geometry, this.#colorMaterial(hex), { position: middle.toArray(), castShadow });
  }

  /** One plain cloth-like material a color. */
  #colorMaterial(hex) {
    const { materials } = this.worn;
    if (!materials.has(hex)) {
      const material = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness: 0 });
      material.userData.matte = true;
      materials.set(hex, material);
    }
    return materials.get(hex);
  }

  #removeWorn() {
    for (const part of Object.values(this.parts)) part.clear();
    this.cloak.clear();
    this.mantle.clear();
    this.parts.extra.add(this.cloakMirror);
    for (const geometry of this.worn.geometries) geometry.dispose();
    for (const material of this.worn.materials.values()) material.dispose();
    this.worn.geometries.length = 0;
    this.worn.materials.clear();
  }

  /** Frees everything the rig made. The library's materials are not the rig's to free. */
  dispose() {
    this.#dropKit();
    this.#removeWorn();
    this.group.traverse((node) => { if (node.isMesh) node.geometry.dispose(); });
    this.group.removeFromParent();
  }

  #buildTorchArm() {
    const mat = this.materialsByPart;
    this.torchArm = new THREE.Group();
    this.torchArm.position.set(-0.27, 1.07, 0);
    this.torchArmBase = this.torchArm.position.clone();
    this.body.add(this.torchArm);

    const hand = [-0.15, 0.35, 0.13];
    const flameBase = [-0.15, 0.75, 0.16];

    // Torch handle rises from the raised hand to the flame cup.
    const handleTop = [flameBase[0], flameBase[1] - 0.07, flameBase[2]];
    addLimb(this.torchArm, mat.wood, hand, handleTop, 0.034, 0.044, 7);
    addSphere(this.torchArm, mat.iron, 0.075, handleTop, { scale: [1.15, 0.5, 1.15] });
    addBox(this.torchArm, mat.leatherDark, [0.12, 0.05, 0.12], [flameBase[0], flameBase[1] - 0.04, flameBase[2]]);

    this.torchAnchor = new THREE.Group();
    this.torchAnchor.name = 'HeroTorchAnchor';
    this.torchAnchorBase = new THREE.Vector3(flameBase[0], flameBase[1], flameBase[2]);
    this.torchAnchor.position.copy(this.torchAnchorBase);
    this.torchArm.add(this.torchAnchor);
  }

  #buildSwordArm() {
    const mat = this.materialsByPart;
    this.swordArm = new THREE.Group();
    this.swordArm.position.set(0.27, 1.07, 0);
    this.body.add(this.swordArm);

    const hand = [0.15, -0.42, 0.18];

    this.sword = new THREE.Group();
    this.sword.name = 'HeroSword';
    this.sword.position.set(hand[0], hand[1], hand[2]);
    this.swordArm.add(this.sword);

    // Grip, pommel, guard, blade, and tapered tip all extend along local +Y.
    this.sword.add(makeMesh(new THREE.CylinderGeometry(0.032, 0.036, 0.18, 7), mat.leatherDark, {
      position: [0, -0.04, 0],
    }));
    addSphere(this.sword, mat.gold, 0.052, [0, -0.145, 0], { scale: [1, 0.85, 1] });
    addBox(this.sword, mat.steel, [0.25, 0.055, 0.075], [0, 0.055, 0]);
    addBox(this.sword, mat.blade, [0.074, 0.62, 0.028], [0, 0.395, 0], { castShadow: true });
    const bladeTip = makeMesh(new THREE.ConeGeometry(0.047, 0.13, 4), mat.blade, {
      position: [0, 0.77, 0],
      rotation: [0, Math.PI / 4, 0],
      scale: [1.08, 1, 0.38],
    });
    this.sword.add(bladeTip);

    this.swordTip = new THREE.Object3D();
    this.swordTip.name = 'HeroSwordTip';
    this.swordTip.position.set(0, 0.84, 0);
    this.sword.add(this.swordTip);
  }

  /** World-space position of the sword tip (for arc trails / hit sparks later). */
  getSwordTipWorld(target = new THREE.Vector3()) {
    this.group.updateWorldMatrix(true, true);
    return this.swordTip.getWorldPosition(target);
  }

  getTorchAnchor() {
    return this.torchAnchor;
  }

  /**
   * Pose the rig. `anim` fields:
   *   speed      0..1 fraction of full run speed (drives gait)
   *   action     'idle' | 'walk' | 'attack' | 'cast' | 'roll' | 'flinch'
   *   actionTime seconds since the action began
   *   facing     world yaw in radians (0 faces +Z)
   */
  update(dt, time, anim = {}) {
    const speed = clamp01(anim.speed ?? 0);
    const action = anim.action ?? (speed > 0.03 ? 'walk' : 'idle');
    const facing = Number.isFinite(anim.facing) ? anim.facing : this.facing;
    this.facing = facing;
    this.time = time;
    this.lastAction = action;
    this.lastSpeed = speed;
    this.group.rotation.y = facing;
    this.float.position.y = 0.035 * Math.sin(time * 2.2);
    this.float.rotation.y = 0.12 * Math.sin(time * 1.3);

    if (Number.isFinite(anim.walkPhase)) {
      this.walkPhase = anim.walkPhase;
    } else if (speed > 0.03 && action !== 'roll') {
      this.walkPhase += dt * 11.5 * speed;
    }
    const phase = this.walkPhase;

    // Reset to the neutral pose before applying the current action.
    this.rollPivot.rotation.set(0, 0, 0);
    this.rollPivot.position.set(0, 0.62, 0);
    this.body.position.set(0, -0.62, 0);
    this.body.rotation.set(0, 0, 0);
    this.body.scale.set(1, 1, 1);
    this.leftLeg.rotation.set(0, 0, 0);
    this.rightLeg.rotation.set(0, 0, 0);
    this.torchArm.position.copy(this.torchArmBase);
    this.torchArm.rotation.set(0, 0, 0);
    this.torchAnchor.position.copy(this.torchAnchorBase);
    this.torchAnchor.rotation.set(0, 0, 0);
    this.swordArm.rotation.set(0, 0, 0);
    this.sword.rotation.set(2.35, 0, 0);
    this.sword.scale.y = 1;
    this.sword.visible = true;
    this.head.rotation.set(0, 0, 0);
    this.cloak.rotation.set(0, Math.PI / 7, 0);
    this.mantle.rotation.set(0, Math.PI / 7, 0);

    if (action === 'attack') {
      const index = Math.max(0, Math.min(2, Math.round(anim.attackIndex ?? 0)));
      const p = clamp01(anim.attackProgress ?? 0);
      const ease = (t) => t * t * (3 - 2 * t);
      const w = ease(Math.min(1, p / 0.3));
      const s = ease(clamp01((p - 0.3) / 0.28));
      const r = ease(clamp01((p - 0.58) / 0.42));
      let armX;
      let swordX;
      let armZ;
      let yaw;
      let lean;

      if (index === 0) {
        // Diagonal cut from high right to low left.
        armX = -1.15 * w + 2.1 * s - 0.95 * r;
        swordX = 2.15 - 0.55 * w + 1.05 * s - 0.5 * r;
        armZ = -0.25 * w + 0.55 * s - 0.3 * r;
        yaw = 0.75 * w - 1.35 * s + 0.6 * r;
        lean = 0.06 * s;
      } else if (index === 1) {
        // Backhand return cut.
        armX = -0.75 * w + 1.55 * s - 0.8 * r;
        swordX = 2.3 - 0.8 * w + 1.25 * s - 0.45 * r;
        armZ = 0.45 * w - 0.95 * s + 0.5 * r;
        yaw = -0.7 * w + 1.3 * s - 0.6 * r;
        lean = 0.05 * s;
      } else {
        // Heavy overhead finisher.
        armX = -2.25 * w + 3.15 * s - 0.9 * r;
        swordX = 1.55 - 0.45 * w + 1.3 * s - 0.85 * r;
        armZ = -0.1 * w + 0.25 * s - 0.15 * r;
        yaw = 0.4 * w - 0.75 * s + 0.35 * r;
        lean = -0.2 * w + 0.52 * s - 0.32 * r;
      }

      // Two of a lash's go straight out; the third goes round, and brings them in.
      if (THRUSTS.includes(this.weaponKind) || (this.weaponKind === 'lash' && index < 2)) {
        // Drawn back, then straight out in front: a jab, a stab or a shot.
        armX = 0.85 * w - 2.2 * s + 1.35 * r;
        swordX = 2.35 - 1.6 * w + 2.15 * s - 0.55 * r;
        armZ = (index === 1 ? 0.22 : -0.12) * s * (1 - r);
        yaw = 0.7 * w - 1.25 * s + 0.55 * r;
        lean = (index === 2 ? 0.34 : 0.2) * s * (1 - r) - 0.08 * w * (1 - s);
      }
      let sink = 0.02 * s + (index === 2 ? 0.07 : 0.03) * s * (1 - r);
      if (WEIGHTY.includes(this.weaponKind)) {
        // The whole of them goes with it: back under its weight, and then after it.
        armX *= 1.2;
        yaw *= 1.25;
        lean += -0.16 * w + 0.36 * s - 0.2 * r;
        sink += 0.06 * s * (1 - r);
      } else if (this.weaponKind === 'ranged' || this.weaponKind === 'scatter') {
        // Levelled, and then it kicks.
        const kick = s * (1 - r) * (this.weaponKind === 'scatter' ? 1.7 : 1);
        armX = -1.35 * w + 0.1 * s + 1.25 * r - 0.35 * Math.sin(Math.PI * s);
        swordX = 2.35 + 0.75 * w - 0.1 * s - 0.65 * r;
        yaw = 0.35 * w - 0.2 * s - 0.15 * r;
        lean = 0.1 * w - 0.32 * kick - 0.1 * r * (1 - r);
        sink = 0.03 * kick;
      } else if (this.weaponKind === 'flail') {
        // Held out level, and round they go after it, once.
        armX = -1.2 * w - 0.15 * s + 1.35 * r;
        swordX = 2.15 + 0.5 * w - 0.35 * s - 0.15 * r;
        armZ = 0.5 * w - 0.5 * r;
        yaw = 0;
        lean = 0.1 * s * (1 - r);
      } else if (this.weaponKind === 'thrown') {
        // Back past the hip, and let go of with a flat hand.
        armX = 0.35 * w - 1.6 * s + 1.25 * r;
        armZ = 0.7 * w - 1.05 * s + 0.35 * r;
        yaw = 0.95 * w - 1.6 * s + 0.65 * r;
        this.sword.visible = p < 0.31 || p > 0.9; // It is out there, and then it is back.
      } else if (this.weaponKind === 'lash') {
        this.sword.scale.y = 1 + (index < 2 ? 2 : 1.4) * s * (1 - r); // let out, and wound in
      } else if (this.weaponKind === 'twin') {
        yaw *= 0.7;
        lean += 0.16 * s * (1 - r);
      }

      this.swordArm.rotation.x = armX;
      this.swordArm.rotation.z = armZ;
      this.sword.rotation.x = swordX;
      this.body.rotation.y = yaw * 0.7;
      this.body.rotation.x = lean;
      this.body.position.y = -0.62 - sink;
      this.head.rotation.y = -this.body.rotation.y * 0.6; // the eyes stay on who is hit
      if (this.weaponKind === 'flail') this.body.rotation.y = (index === 1 ? 1 : -1) * (0.6 * w * (1 - s) - Math.PI * 2 * s * (p < 0.58 ? 1 : 0));
      this.torchArm.rotation.z = -0.12 * s + 0.06 * w;
      this.torchArm.rotation.x = -0.08 * w + 0.1 * s;
      const stride = index === 2 || WEIGHTY.includes(this.weaponKind) ? 1.5 : 1;
      this.leftLeg.rotation.x = (0.3 * w - 0.75 * s + 0.45 * r) * stride;
      this.rightLeg.rotation.x = (-0.22 * w + 0.6 * s - 0.38 * r) * stride;
      this.cloak.rotation.x = -0.05 + 0.12 * w - 0.4 * s + 0.28 * r;
      return;
    }

    // A leap under way: the rules say how far along it is, and the height is only drawn.
    if (action === 'cast' && Number.isFinite(anim.leap)) {
      const p = clamp01(anim.leap);
      this.#tumble(p);
      this.rollPivot.position.y += LEAP_HEIGHT * 4 * p * (1 - p);
      return;
    }

    if (action === 'cast') {
      const p = clamp01(anim.castProgress ?? 0);
      const ease = (t) => t * t * (3 - 2 * t);
      const raise = ease(clamp01(p / 0.35));
      const release = ease(clamp01((p - 0.45) / 0.2));
      const settle = 1 - ease(clamp01((p - 0.8) / 0.2));
      if (anim.castKind === 'spell') {
        // Sword straight up like a staff, both arms wide, up on the toes; then a sweep forward.
        this.swordArm.rotation.x = (-2.7 * raise + 0.9 * release) * settle;
        this.swordArm.rotation.z = 0.35 * raise * settle;
        this.sword.rotation.x = 2.35 + (0.35 * raise - 0.5 * release) * settle;
        this.torchArm.rotation.z = 0.55 * raise * settle;
        this.body.rotation.x = (-0.22 * raise + 0.42 * release) * settle;
        this.body.position.y = -0.62 + 0.09 * raise * (1 - release);
        this.head.rotation.x = (-0.3 * raise + 0.3 * release) * settle;
        this.cloak.rotation.x = (0.12 * raise - 0.3 * release) * settle;
        return;
      }
      // Low and coiled with the sword drawn back; then a lunge with the point out in front.
      this.swordArm.rotation.x = (0.85 * raise - 2.2 * release) * settle;
      this.sword.rotation.x = 2.35 + (-1.6 * raise + 2.15 * release) * settle;
      this.body.rotation.y = (0.6 * raise - 0.95 * release) * settle;
      this.body.rotation.x = (0.15 * raise + 0.3 * release) * settle;
      this.body.position.y = -0.62 - 0.12 * raise * settle;
      this.torchArm.rotation.x = 0.5 * raise * settle;
      this.leftLeg.rotation.x = -0.75 * raise * settle;
      this.rightLeg.rotation.x = 0.75 * raise * settle;
      this.cloak.rotation.x = -0.25 * release * settle;
      return;
    }

    if (action === 'roll') {
      const duration = anim.rollDuration ?? 0.4;
      this.#tumble(clamp01((anim.actionTime ?? 0) / duration));
      return;
    }

    if (action === 'flinch') {
      const duration = anim.flinchDuration ?? 0.28;
      const progress = clamp01((anim.actionTime ?? 0) / duration);
      const pulse = Math.sin(Math.PI * progress);
      this.body.rotation.x = -0.32 * pulse;
      this.body.rotation.z = 0.14 * pulse * Math.sin(progress * Math.PI * 2 + 0.5);
      this.body.position.x = 0.055 * pulse * Math.sin(progress * Math.PI * 2);
      this.body.position.y = -0.62 - 0.045 * pulse;
      this.head.rotation.x = -0.18 * pulse;
      this.torchArm.rotation.z = 0.17 * pulse * Math.sin(progress * Math.PI * 3);
      this.torchArm.rotation.x = -0.12 * pulse;
      this.swordArm.rotation.x = 0.3 * pulse;
      this.leftLeg.rotation.x = 0.13 * pulse;
      this.rightLeg.rotation.x = -0.1 * pulse;
      this.cloak.rotation.x = 0.14 * pulse;
      return;
    }

    if (speed > 0.03 || action === 'walk') {
      const stride = Math.sin(phase);
      const doubleStep = Math.sin(phase * 2);
      const gait = Math.max(0.35, speed);

      this.leftLeg.rotation.x = 0.64 * stride * gait;
      this.rightLeg.rotation.x = -0.64 * stride * gait;
      this.body.position.y = -0.62 + 0.038 * Math.abs(doubleStep) * gait;
      this.body.rotation.z = 0.045 * stride * gait;
      this.body.rotation.x = 0.06 * gait;
      this.head.rotation.z = -0.025 * stride * gait;

      // Torch arm and flame lag a little behind each step.
      this.torchArm.rotation.x = -0.05 + 0.085 * Math.sin(phase * 2 + 0.8) * gait;
      this.torchArm.rotation.z = 0.05 * Math.sin(phase + 0.6) * gait;
      this.torchAnchor.rotation.x = 0.09 * Math.sin(phase + 1.4) * gait;
      this.torchAnchor.rotation.z = 0.065 * Math.sin(phase * 2 + 0.2) * gait;

      // Sword arm counter-swings with the opposite leg.
      this.swordArm.rotation.x = -0.42 * stride * gait;
      this.swordArm.rotation.z = -0.04 + 0.035 * stride * gait;
      this.sword.rotation.x = 2.35 + 0.1 * Math.sin(phase + 0.5) * gait;

      this.cloak.rotation.x = -0.07 - 0.055 * Math.abs(stride) * gait - 0.035 * Math.sin(phase * 2 + 0.7) * gait;
      this.mantle.rotation.x = -0.025 * Math.abs(stride) * gait;
      return;
    }

    // Idle: slow breathing, tiny weight shifts, torch flame gently swaying.
    const breathe = Math.sin(time * 1.8);
    const sway = Math.sin(time * 1.25 + 0.4);
    this.body.position.y = -0.62 + 0.009 * breathe;
    this.body.rotation.z = 0.012 * sway;
    this.torchArm.rotation.z = 0.032 * Math.sin(time * 1.6) + 0.018 * Math.sin(time * 2.3 + 1);
    this.torchArm.rotation.x = 0.022 * Math.sin(time * 1.35 + 0.5);
    this.torchAnchor.rotation.z = 0.045 * Math.sin(time * 1.9 + 0.8);
    this.torchAnchor.rotation.x = 0.035 * Math.sin(time * 2.4 + 0.3);
    this.swordArm.rotation.x = 0.035 * Math.sin(time * 1.8 + 0.3);
    this.sword.rotation.x = 2.35 + 0.03 * Math.sin(time * 1.5);
    this.head.rotation.z = 0.025 * Math.sin(time * 0.9 + 0.5);
    this.cloak.rotation.x = -0.018 + 0.012 * Math.sin(time * 1.4);
  }

  /** Curled up and turned over, `progress` of the way round. */
  #tumble(progress) {
    this.rollPivot.rotation.x = progress * TAU;
    this.body.position.y = -0.48;
    this.body.scale.set(1.04, 0.68, 1.04);
    this.body.rotation.x = 0.12;
    this.leftLeg.rotation.x = 0.5;
    this.rightLeg.rotation.x = -0.35;
    this.torchArm.rotation.z = -0.28;
    this.torchArm.rotation.x = -0.15;
    this.swordArm.rotation.x = 0.35;
    this.sword.rotation.x = 2.85;
    this.cloak.rotation.x = -0.16;
  }

  getInfo() {
    return {
      action: this.lastAction,
      speed: this.lastSpeed ?? 0,
      walkPhase: Number(this.walkPhase.toFixed(4)),
      facing: Number(this.facing.toFixed(4)),
      bodyHeight: this.height,
      pose: {
        rollRotationX: Number(this.rollPivot.rotation.x.toFixed(4)),
        bodyLeanX: Number(this.body.rotation.x.toFixed(4)),
        bodyY: Number(this.body.position.y.toFixed(4)),
        leftLegX: Number(this.leftLeg.rotation.x.toFixed(4)),
        rightLegX: Number(this.rightLeg.rotation.x.toFixed(4)),
        torchSwayX: Number(this.torchAnchor.rotation.x.toFixed(4)),
      },
      parts: {
        hasSword: Boolean(this.sword),
        hasTorchAnchor: Boolean(this.torchAnchor),
        look: { ...this.look },
        race: this.race,
      },
    };
  }
}
