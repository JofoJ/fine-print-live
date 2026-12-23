import * as THREE from 'three';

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

/**
 * Procedural hooded adventurer. Local +Z is forward, +X is the sword side.
 * All animation is code-driven so gameplay state can pose it directly.
 */
export class HeroRig {
  constructor(materials) {
    this.materials = materials;
    this.height = 1.64;
    this.walkPhase = 0;
    this.facing = 0.22;
    this.time = 0;
    this.lastAction = 'idle';

    const mat = {
      cloak: materials.get('cloak'),
      cloth: materials.get('cloth'),
      iron: materials.get('iron'),
      steel: materials.get('steel'),
      leather: materials.get('leather'),
      leatherDark: materials.get('leatherDark'),
      wood: materials.get('wood'),
      blade: materials.get('blade'),
      skin: materials.get('skin'),
      gold: materials.get('gold'),
      stoneDark: materials.get('stoneDark'),
    };
    this.materialsByPart = mat;

    this.group = new THREE.Group();
    this.group.name = 'Hero';

    // Roll pivot sits at hip height so a dodge roll can tumble the whole body.
    this.rollPivot = new THREE.Group();
    this.rollPivot.position.y = 0.62;
    this.group.add(this.rollPivot);

    this.body = new THREE.Group();
    this.body.position.y = -0.62;
    this.rollPivot.add(this.body);

    this.#buildLegs();
    this.#buildTorsoAndCloak();
    this.#buildHead();
    this.#buildTorchArm();
    this.#buildSwordArm();

    this.update(0, 0, { speed: 0, action: 'idle', facing: this.facing });
  }

  #buildLegs() {
    const mat = this.materialsByPart;
    const buildLeg = (side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.14, 0.62, 0);
      addLimb(leg, mat.leather, [0, 0, 0], [0, -0.28, 0], 0.09, 0.072).castShadow = true;
      addSphere(leg, mat.steel, 0.075, [0, -0.28, 0.045], { scale: [1, 0.82, 0.82] });
      addLimb(leg, mat.leatherDark, [0, -0.28, 0], [0, -0.53, 0], 0.072, 0.062).castShadow = true;
      addBox(leg, mat.leatherDark, [0.17, 0.13, 0.29], [0, -0.555, 0.055]);
      addBox(leg, mat.iron, [0.18, 0.06, 0.1], [0, -0.59, 0.175]);
      this.body.add(leg);
      return leg;
    };
    this.leftLeg = buildLeg(-1);
    this.rightLeg = buildLeg(1);
  }

  #buildTorsoAndCloak() {
    const mat = this.materialsByPart;

    // Draped cloak: open cylinder wrapping the back, plus a shoulder mantle.
    this.cloak = makeMesh(
      new THREE.CylinderGeometry(0.22, 0.34, 0.8, 7, 1, true),
      mat.cloak,
      { position: [0, 0.74, -0.11], scale: [1, 1, 0.62], rotation: [0, Math.PI / 7, 0], name: 'HeroCloak', castShadow: true },
    );
    this.body.add(this.cloak);

    this.mantle = makeMesh(
      new THREE.CylinderGeometry(0.25, 0.37, 0.24, 7, 1, true),
      mat.cloak,
      { position: [0, 1.03, -0.05], scale: [1, 1, 0.72], rotation: [0, Math.PI / 7, 0], name: 'HeroMantle', castShadow: true },
    );
    this.body.add(this.mantle);

    // Armoured torso with a leather belt and gold buckle.
    addBox(this.body, mat.steel, [0.42, 0.42, 0.27], [0, 0.9, 0], { castShadow: true });
    addBox(this.body, mat.steel, [0.33, 0.2, 0.055], [0, 0.97, 0.15]);
    addBox(this.body, mat.iron, [0.28, 0.065, 0.03], [0, 0.825, 0.16]);
    addBox(this.body, mat.cloak, [0.12, 0.31, 0.028], [0, 0.76, 0.158]);
    addBox(this.body, mat.leather, [0.46, 0.078, 0.3], [0, 0.675, 0]);
    addBox(this.body, mat.gold, [0.09, 0.09, 0.035], [0, 0.675, 0.17]);

    // Pauldrons and a short scarf/neck wrap.
    addSphere(this.body, mat.steel, 0.135, [-0.27, 1.07, 0], { scale: [1.08, 0.76, 1.0] });
    addSphere(this.body, mat.steel, 0.135, [0.27, 1.07, 0], { scale: [1.08, 0.76, 1.0] });
    addBox(this.body, mat.cloak, [0.3, 0.08, 0.25], [0, 1.12, 0]);

    // Back clasp so the cloak reads from the side.
    addBox(this.body, mat.gold, [0.08, 0.08, 0.03], [0, 1.02, -0.235]);
  }

  #buildHead() {
    const mat = this.materialsByPart;
    this.head = new THREE.Group();
    this.head.position.set(0, 1.14, 0);
    this.body.add(this.head);

    // Pale face inside a dark hood opening.
    addSphere(this.head, mat.stoneDark, 0.155, [0, 0.15, 0.055], { scale: [0.95, 1.05, 0.72] });
    addSphere(this.head, mat.skin, 0.118, [0, 0.15, 0.128], { scale: [0.86, 0.98, 0.62] });
    for (const side of [-1, 1]) {
      addBox(this.head, mat.stoneDark, [0.024, 0.028, 0.018], [side * 0.043, 0.172, 0.2]);
    }

    // Hood shell and drooping point.
    addSphere(this.head, mat.cloak, 0.242, [0, 0.17, -0.075], { scale: [1.02, 1.04, 0.95], castShadow: true });
    const tip = makeMesh(new THREE.ConeGeometry(0.13, 0.3, 7), mat.cloak, {
      position: [0, 0.37, -0.15],
      rotation: [-0.5, 0, 0],
    });
    this.head.add(tip);
    addBox(this.head, mat.cloak, [0.38, 0.1, 0.3], [0, 0.005, 0.01]);
  }

  #buildTorchArm() {
    const mat = this.materialsByPart;
    this.torchArm = new THREE.Group();
    this.torchArm.position.set(-0.27, 1.07, 0);
    this.torchArmBase = this.torchArm.position.clone();
    this.body.add(this.torchArm);

    const elbow = [-0.2, 0.17, 0.04];
    const hand = [-0.15, 0.35, 0.13];
    const flameBase = [-0.15, 0.75, 0.16];

    addLimb(this.torchArm, mat.leather, [0, 0, 0], elbow, 0.08, 0.068);
    addSphere(this.torchArm, mat.steel, 0.078, elbow, { scale: [1, 0.9, 0.9] });
    addLimb(this.torchArm, mat.steel, elbow, hand, 0.066, 0.056);
    addSphere(this.torchArm, mat.leather, 0.072, hand, { scale: [1, 0.95, 1] });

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

    const elbow = [0.12, -0.22, 0.08];
    const hand = [0.15, -0.42, 0.18];

    addLimb(this.swordArm, mat.leather, [0, 0, 0], elbow, 0.08, 0.068);
    addSphere(this.swordArm, mat.steel, 0.078, elbow, { scale: [1, 0.9, 0.9] });
    addLimb(this.swordArm, mat.steel, elbow, hand, 0.066, 0.056);
    addSphere(this.swordArm, mat.leather, 0.072, hand, { scale: [1, 0.95, 1] });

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
        yaw = 0.28 * w - 0.52 * s + 0.24 * r;
        lean = 0.06 * s;
      } else if (index === 1) {
        // Backhand return cut.
        armX = -0.75 * w + 1.55 * s - 0.8 * r;
        swordX = 2.3 - 0.8 * w + 1.25 * s - 0.45 * r;
        armZ = 0.45 * w - 0.95 * s + 0.5 * r;
        yaw = -0.3 * w + 0.6 * s - 0.3 * r;
        lean = 0.05 * s;
      } else {
        // Heavy overhead finisher.
        armX = -2.25 * w + 3.15 * s - 0.9 * r;
        swordX = 1.55 - 0.45 * w + 1.3 * s - 0.85 * r;
        armZ = -0.1 * w + 0.25 * s - 0.15 * r;
        yaw = 0.18 * w - 0.36 * s + 0.18 * r;
        lean = 0.16 * s - 0.04 * r;
      }

      this.swordArm.rotation.x = armX;
      this.swordArm.rotation.z = armZ;
      this.sword.rotation.x = swordX;
      this.body.rotation.y = yaw * 0.7;
      this.body.rotation.x = lean;
      this.body.position.y = -0.62 - 0.02 * s;
      this.torchArm.rotation.z = -0.12 * s + 0.06 * w;
      this.torchArm.rotation.x = -0.08 * w + 0.1 * s;
      this.leftLeg.rotation.x = 0.22 * w - 0.32 * s;
      this.rightLeg.rotation.x = -0.16 * w + 0.24 * s;
      this.cloak.rotation.x = -0.05 - 0.1 * s;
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
      const progress = clamp01((anim.actionTime ?? 0) / duration);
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
        hasCloak: Boolean(this.cloak),
        hasHood: Boolean(this.head),
        hasSword: Boolean(this.sword),
        hasTorchAnchor: Boolean(this.torchAnchor),
      },
    };
  }
}
