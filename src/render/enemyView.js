import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function transformed(geometry, { position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') g.deleteAttribute(name);
  }
  if (!g.getAttribute('uv')) {
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
  }
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(position[0], position[1], position[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rotation[0], rotation[1], rotation[2])),
    new THREE.Vector3(scale[0], scale[1], scale[2]),
  );
  g.applyMatrix4(matrix);
  return g;
}

function mergeParts(parts) {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  if (!merged) throw new Error('Failed to merge enemy template geometry');
  return merged;
}

function box(size, position, options = {}) {
  return transformed(new THREE.BoxGeometry(size[0], size[1], size[2]), { ...options, position });
}

function sphere(radius, position, options = {}) {
  return transformed(
    new THREE.SphereGeometry(radius, options.widthSegments ?? 8, options.heightSegments ?? 6),
    { ...options, position },
  );
}

function cylinder(radiusTop, radiusBottom, height, position, options = {}) {
  return transformed(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, options.segments ?? 6),
    { ...options, position },
  );
}

function limb(start, end, radiusStart, radiusEnd, segments = 6) {
  const from = new THREE.Vector3(start[0], start[1], start[2]);
  const to = new THREE.Vector3(end[0], end[1], end[2]);
  const direction = to.clone().sub(from);
  const length = direction.length();
  const geometry = new THREE.CylinderGeometry(radiusEnd, radiusStart, length, segments);
  const quaternion = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, direction.normalize());
  const matrix = new THREE.Matrix4().compose(
    from.clone().add(to).multiplyScalar(0.5),
    quaternion,
    new THREE.Vector3(1, 1, 1),
  );
  geometry.applyMatrix4(matrix);
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

function ease(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function buildSkeletonTemplates(materials) {
  const boneParts = [];
  // Legs, feet, pelvis.
  for (const side of [-1, 1]) {
    boneParts.push(limb([side * 0.12, 0.64, 0], [side * 0.12, 0.34, 0.02], 0.06, 0.05));
    boneParts.push(limb([side * 0.12, 0.34, 0.02], [side * 0.12, 0.08, 0], 0.05, 0.045));
    boneParts.push(box([0.16, 0.08, 0.27], [side * 0.12, 0.04, 0.07]));
  }
  boneParts.push(box([0.3, 0.13, 0.2], [0, 0.67, 0]));
  // Spine, ribs, sternum, shoulders.
  boneParts.push(cylinder(0.045, 0.05, 0.44, [0, 0.93, 0]));
  for (const y of [0.84, 0.96, 1.08]) boneParts.push(box([0.4, 0.06, 0.24], [0, y, 0.01]));
  boneParts.push(box([0.065, 0.34, 0.065], [0, 0.96, 0.12]));
  boneParts.push(box([0.5, 0.085, 0.14], [0, 1.19, 0]));
  // Skull and jaw.
  boneParts.push(sphere(0.17, [0, 1.39, 0], { scale: [1, 1.05, 0.95] }));
  boneParts.push(box([0.18, 0.075, 0.15], [0, 1.25, 0.07]));
  // Left arm (shield side) and right arm (sword side).
  boneParts.push(limb([-0.29, 1.16, 0], [-0.42, 0.93, 0.08], 0.055, 0.045));
  boneParts.push(limb([-0.42, 0.93, 0.08], [-0.37, 0.74, 0.24], 0.045, 0.04));
  boneParts.push(limb([0.29, 1.16, 0], [0.43, 0.96, 0.1], 0.055, 0.045));
  boneParts.push(limb([0.43, 0.96, 0.1], [0.36, 0.82, 0.28], 0.045, 0.04));

  const gearParts = [];
  for (const side of [-1, 1]) {
    gearParts.push(sphere(0.115, [side * 0.3, 1.2, 0], { scale: [1.05, 0.72, 1] }));
  }
  gearParts.push(box([0.34, 0.06, 0.22], [0, 0.69, 0]));
  // Round shield facing forward, with a boss.
  gearParts.push(transformed(new THREE.CylinderGeometry(0.27, 0.27, 0.065, 12), {
    position: [-0.38, 0.82, 0.33],
    rotation: [Math.PI / 2, 0, 0],
  }));
  gearParts.push(sphere(0.075, [-0.38, 0.82, 0.38], { scale: [1, 1, 0.6] }));

  const swordParts = [];
  swordParts.push(cylinder(0.03, 0.034, 0.16, [0, -0.05, 0], { segments: 6 }));
  swordParts.push(box([0.22, 0.05, 0.075], [0, 0.045, 0]));
  swordParts.push(box([0.075, 0.62, 0.03], [0, 0.39, 0]));
  swordParts.push(transformed(new THREE.ConeGeometry(0.048, 0.13, 4), {
    position: [0, 0.765, 0],
    rotation: [0, Math.PI / 4, 0],
    scale: [1.08, 1, 0.38],
  }));

  const eyeParts = [];
  for (const side of [-1, 1]) eyeParts.push(sphere(0.04, [side * 0.066, 1.41, 0.142], { widthSegments: 6, heightSegments: 4 }));

  return {
    body: mergeParts(boneParts),
    gear: mergeParts(gearParts),
    sword: mergeParts(swordParts),
    eyes: mergeParts(eyeParts),
    materials: {
      bone: materials.get('bone'),
      iron: materials.get('iron'),
      blade: materials.get('blade'),
      eyes: new THREE.MeshBasicMaterial({ color: 0xff7a33, toneMapped: false }),
    },
  };
}

function buildRatTemplates(materials) {
  const bodyParts = [];
  bodyParts.push(sphere(0.32, [0, 0.34, 0], { scale: [0.85, 0.62, 1.3] }));
  bodyParts.push(sphere(0.2, [0, 0.38, 0.38], { scale: [0.92, 0.82, 1.0] }));
  bodyParts.push(sphere(0.1, [0, 0.33, 0.57], { scale: [0.8, 0.7, 1.1] }));
  for (const side of [-1, 1]) {
    bodyParts.push(sphere(0.075, [side * 0.13, 0.55, 0.31], { scale: [0.8, 1.2, 0.5] }));
    bodyParts.push(limb([side * 0.16, 0.25, 0.24], [side * 0.18, 0.03, 0.27], 0.04, 0.035));
    bodyParts.push(limb([side * 0.17, 0.25, -0.22], [side * 0.2, 0.03, -0.24], 0.045, 0.04));
  }
  bodyParts.push(limb([0, 0.33, -0.36], [0, 0.27, -0.64], 0.035, 0.028));
  bodyParts.push(limb([0, 0.27, -0.64], [0, 0.2, -0.92], 0.028, 0.018));

  const toothParts = [];
  for (const side of [-1, 1]) toothParts.push(box([0.035, 0.09, 0.035], [side * 0.045, 0.26, 0.64]));
  for (const x of [-0.18, 0.18]) {
    for (const z of [0.24, -0.22]) toothParts.push(box([0.05, 0.035, 0.08], [x, 0.025, z]));
  }

  const eyeParts = [];
  for (const side of [-1, 1]) eyeParts.push(sphere(0.037, [side * 0.096, 0.46, 0.51], { widthSegments: 6, heightSegments: 4 }));

  return {
    body: mergeParts(bodyParts),
    teeth: mergeParts(toothParts),
    eyes: mergeParts(eyeParts),
    materials: {
      fur: materials.get('leatherDark'),
      bone: materials.get('bone'),
      eyes: new THREE.MeshBasicMaterial({ color: 0xff4a2a, toneMapped: false }),
    },
  };
}

function buildSlimeTemplates(materials) {
  const bodyParts = [];
  bodyParts.push(sphere(0.44, [0, 0.42, 0], { scale: [1, 0.72, 1], widthSegments: 10, heightSegments: 7 }));
  bodyParts.push(sphere(0.22, [0, 0.7, 0], { scale: [1, 0.8, 1] }));
  for (const side of [-1, 1]) {
    bodyParts.push(sphere(0.16, [side * 0.3, 0.3, 0], { scale: [0.8, 0.7, 0.8] }));
  }
  const coreParts = [sphere(0.18, [0, 0.45, 0.08], { widthSegments: 8, heightSegments: 6 })];
  const eyeParts = [];
  for (const side of [-1, 1]) {
    eyeParts.push(sphere(0.048, [side * 0.15, 0.54, 0.35], { widthSegments: 6, heightSegments: 4 }));
  }
  return {
    body: mergeParts(bodyParts),
    core: mergeParts(coreParts),
    eyes: mergeParts(eyeParts),
    materials: {
      goo: materials.get('goo'),
      core: new THREE.MeshBasicMaterial({ color: 0xb8ff6a, toneMapped: false }),
      eyes: new THREE.MeshBasicMaterial({ color: 0xfff08a, toneMapped: false }),
    },
  };
}

/**
 * Instanced-free enemy visuals built from shared merged template geometry.
 * Each skeleton uses ~7 draw calls (body, gear, sword, eyes, rim, ring, flash)
 * instead of dozens of per-bone meshes.
 */
export class EnemyView {
  constructor({ enemies, combat, materials, textures, scene, time = 0 }) {
    this.enemies = enemies;
    this.combat = combat;
    this.materials = materials;
    this.textures = textures;
    this.views = new Map();
    this.group = new THREE.Group();
    this.group.name = 'EnemyViews';
    if (scene) scene.add(this.group);
    this.templates = {
      skeleton: buildSkeletonTemplates(materials),
      rat: buildRatTemplates(materials),
      slime: buildSlimeTemplates(materials),
    };
    this.time = time;
  }

  #createView(target) {
    const template = this.templates.skeleton;
    const root = new THREE.Group();
    root.name = `EnemyView:${target.id}`;
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const bodyMesh = new THREE.Mesh(template.body, template.materials.bone);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyGroup.add(bodyMesh);

    const gearMesh = new THREE.Mesh(template.gear, template.materials.iron);
    gearMesh.castShadow = false;
    gearMesh.receiveShadow = true;
    bodyGroup.add(gearMesh);

    const swordGroup = new THREE.Group();
    swordGroup.position.set(0.36, 0.82, 0.28);
    swordGroup.rotation.x = 0.55;
    const swordMesh = new THREE.Mesh(template.sword, template.materials.blade);
    swordMesh.castShadow = true;
    swordMesh.receiveShadow = true;
    swordGroup.add(swordMesh);
    bodyGroup.add(swordGroup);

    const eyes = new THREE.Mesh(template.eyes, template.materials.eyes);
    eyes.castShadow = false;
    bodyGroup.add(eyes);

    const rimMaterial = this.materials.getSprite('glint').clone();
    rimMaterial.color.set(0x9fc4ff);
    rimMaterial.opacity = 0.24;
    const rim = new THREE.Sprite(rimMaterial);
    rim.position.set(0, 0.98, -0.05);
    rim.scale.set(1.35, 2.0, 1);
    rim.renderOrder = 4;
    root.add(rim);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xff7a33,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.58, 22), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.045;
    ring.renderOrder = 7;
    ring.visible = false;
    root.add(ring);

    const flashMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.78, 9, 7), flashMaterial);
    flash.position.set(0, 0.95, 0);
    flash.castShadow = false;
    flash.visible = false;
    root.add(flash);

    this.group.add(root);
    return {
      root,
      bodyGroup,
      swordGroup,
      eyes,
      rim,
      rimMaterial,
      ring,
      ringMaterial,
      flash,
      flashMaterial,
      phase: Math.random() * TAU,
    };
  }

  #syncSkeleton(view, target, time) {
    const { root, bodyGroup, swordGroup, eyes, ring, ringMaterial, flash, flashMaterial, rimMaterial } = view;
    root.position.set(target.x, 0, target.z);
    root.rotation.y = target.facing;
    root.visible = target.alive;
    if (!target.alive) return;

    const phase = view.phase;
    const moving = target.moveSpeed > 0.2;
    bodyGroup.position.y = moving ? Math.abs(Math.sin(target.walkPhase)) * 0.045 : 0.015 * Math.sin(time * 2 + phase);
    bodyGroup.rotation.set(moving ? 0.05 : 0, 0, 0);

    let swordX = 0.55 + 0.05 * Math.sin(time * 2.2 + phase);
    let swordZ = 0;
    if (target.state === 'windup') {
      const p = ease(target.stateTime / target.windupDuration);
      swordX = 0.55 - 1.95 * p;
      swordZ = -0.45 * p;
      bodyGroup.rotation.x = -0.1 * p;
    } else if (target.state === 'swing') {
      const p = ease(target.swingProgress);
      swordX = -1.4 + 3.25 * p;
      swordZ = 0.3 * (1 - p);
      bodyGroup.rotation.x = 0.12 * p;
    } else if (target.state === 'recover') {
      const p = ease(target.stateTime / target.recoverDuration);
      swordX = 1.85 - 1.3 * p;
      bodyGroup.rotation.x = 0.12 * (1 - p);
    } else if (target.state === 'stagger') {
      swordX = 2.1;
      bodyGroup.rotation.z = Math.sin(target.stagger * 24) * 0.1;
      bodyGroup.position.y = -0.02;
    } else if (target.state === 'stagger' || target.state === 'dead') {
      swordX = 2.1;
    }
    swordGroup.rotation.x = swordX;
    swordGroup.rotation.z = swordZ;

    // Cold rim fades with range so monsters read in the dark without glowing.
    const distanceToHero = this.enemies?.heroController
      ? Math.hypot(target.x - this.enemies.heroController.x, target.z - this.enemies.heroController.z)
      : 3;
    rimMaterial.opacity = 0.16 + 0.14 * Math.min(1, distanceToHero / 6);

    const telegraph = target.alive && target.telegraph > 0.01 ? target.telegraph : 0;
    ring.visible = telegraph > 0.01;
    if (ring.visible) {
      ringMaterial.opacity = telegraph * 0.8;
      const pulse = 1 + 0.1 * Math.sin(time * 22 + phase);
      ring.scale.setScalar(pulse * (0.82 + 0.24 * telegraph));
      ring.rotation.z = time * 1.4;
    }
    eyes.scale.setScalar(1 + 0.45 * telegraph);

    flash.visible = target.hitFlash > 0.01;
    flashMaterial.opacity = Math.min(1, target.hitFlash) * 0.65;
    flash.scale.setScalar(0.86 + target.hitFlash * 0.24);
  }

  #createRatView(target) {
    const template = this.templates.rat;
    const root = new THREE.Group();
    root.name = `EnemyView:${target.id}`;
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const bodyMesh = new THREE.Mesh(template.body, template.materials.fur);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyGroup.add(bodyMesh);

    const teeth = new THREE.Mesh(template.teeth, template.materials.bone);
    teeth.castShadow = false;
    bodyGroup.add(teeth);

    const eyes = new THREE.Mesh(template.eyes, template.materials.eyes);
    eyes.castShadow = false;
    bodyGroup.add(eyes);

    const rimMaterial = this.materials.getSprite('glint').clone();
    rimMaterial.color.set(0xffb070);
    rimMaterial.opacity = 0.2;
    const rim = new THREE.Sprite(rimMaterial);
    rim.position.set(0, 0.38, -0.05);
    rim.scale.set(0.95, 0.95, 1);
    rim.renderOrder = 4;
    root.add(rim);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xff8a3a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 18), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    ring.renderOrder = 7;
    ring.visible = false;
    root.add(ring);

    const flashMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 6), flashMaterial);
    flash.position.set(0, 0.36, 0.05);
    flash.visible = false;
    flash.castShadow = false;
    root.add(flash);

    this.group.add(root);
    return {
      root,
      bodyGroup,
      eyes,
      rim,
      rimMaterial,
      ring,
      ringMaterial,
      flash,
      flashMaterial,
      phase: (target.x * 0.37 + target.z * 0.19) % TAU,
    };
  }

  #syncRat(view, target, time) {
    const { root, bodyGroup, eyes, ring, ringMaterial, flash, flashMaterial, rimMaterial } = view;
    root.position.set(target.x, 0, target.z);
    root.rotation.y = target.facing;
    root.visible = target.alive;
    if (!target.alive) return;

    const phase = view.phase;
    const moving = target.moveSpeed > 0.25;
    bodyGroup.position.set(0, moving ? Math.abs(Math.sin(target.walkPhase)) * 0.045 : 0.01 * Math.sin(time * 3 + phase), 0);
    bodyGroup.rotation.set(0, 0, 0);

    if (target.state === 'windup') {
      const p = ease(target.stateTime / target.windupDuration);
      bodyGroup.position.y = -0.07 * p;
      bodyGroup.rotation.x = -0.22 * p;
    } else if (target.state === 'swing') {
      const p = ease(target.swingProgress);
      bodyGroup.position.z = 0.24 * Math.sin(Math.PI * p);
      bodyGroup.rotation.x = 0.12 * p;
    } else if (target.state === 'retreat') {
      bodyGroup.position.y += 0.03 * Math.abs(Math.sin(target.walkPhase * 1.4));
    } else if (target.state === 'stagger') {
      bodyGroup.rotation.z = Math.sin(target.stagger * 26) * 0.16;
    }

    const distanceToHero = this.enemies?.heroController
      ? Math.hypot(target.x - this.enemies.heroController.x, target.z - this.enemies.heroController.z)
      : 3;
    rimMaterial.opacity = 0.14 + 0.14 * Math.min(1, distanceToHero / 6);

    const telegraph = target.alive && target.telegraph > 0.01 ? target.telegraph : 0;
    ring.visible = telegraph > 0.01;
    if (ring.visible) {
      ringMaterial.opacity = telegraph * 0.8;
      ring.scale.setScalar((0.85 + 0.22 * telegraph) * (1 + 0.08 * Math.sin(time * 24 + phase)));
      ring.rotation.z = time * 1.8;
    }
    eyes.scale.setScalar(1 + 0.5 * telegraph);

    flash.visible = target.hitFlash > 0.01;
    flashMaterial.opacity = Math.min(1, target.hitFlash) * 0.7;
    flash.scale.setScalar(0.86 + target.hitFlash * 0.26);
  }

  #createSlimeView(target) {
    const template = this.templates.slime;
    const root = new THREE.Group();
    root.name = `EnemyView:${target.id}`;
    root.scale.setScalar(target.size === 'small' ? 0.62 : 1);
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const bodyMesh = new THREE.Mesh(template.body, template.materials.goo);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyGroup.add(bodyMesh);

    const core = new THREE.Mesh(template.core, template.materials.core);
    core.castShadow = false;
    bodyGroup.add(core);

    const eyes = new THREE.Mesh(template.eyes, template.materials.eyes);
    eyes.castShadow = false;
    bodyGroup.add(eyes);

    const rimMaterial = this.materials.getSprite('glint').clone();
    rimMaterial.color.set(0x9be060);
    rimMaterial.opacity = 0.2;
    const rim = new THREE.Sprite(rimMaterial);
    rim.position.set(0, 0.45, -0.05);
    rim.scale.set(1.25, 1.05, 1);
    rim.renderOrder = 4;
    root.add(rim);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0x9be060,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 20), ringMaterial);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.045;
    ring.renderOrder = 7;
    ring.visible = false;
    root.add(ring);

    const flashMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.62, 9, 7), flashMaterial);
    flash.position.set(0, 0.45, 0);
    flash.visible = false;
    flash.castShadow = false;
    root.add(flash);

    this.group.add(root);
    return {
      root,
      bodyGroup,
      core,
      eyes,
      rim,
      rimMaterial,
      ring,
      ringMaterial,
      flash,
      flashMaterial,
      phase: (target.x * 0.41 + target.z * 0.23) % TAU,
    };
  }

  #syncSlime(view, target, time) {
    const { root, bodyGroup, core, eyes, ring, ringMaterial, flash, flashMaterial, rimMaterial } = view;
    root.position.set(target.x, 0, target.z);
    root.rotation.y = target.facing;
    root.visible = target.alive;
    if (!target.alive) return;

    const phase = view.phase;
    let lift = 0;
    if (target.hopTime > 0 && target.hopDuration > 0) {
      lift = Math.sin((1 - target.hopTime / target.hopDuration) * Math.PI) * 0.34;
    }
    bodyGroup.position.set(0, lift, 0);
    bodyGroup.rotation.set(0, 0, 0);
    let sx = 1;
    let sy = 1;
    if (target.state === 'windup') {
      const p = ease(target.stateTime / target.windupDuration);
      sx = 1 + 0.2 * p;
      sy = 1 - 0.28 * p;
    } else if (target.state === 'swing') {
      const p = ease(target.swingProgress);
      sx = 1 - 0.14 * (1 - p);
      sy = 1 + 0.24 * (1 - p);
    } else if (target.state === 'stagger') {
      bodyGroup.rotation.z = Math.sin(target.stagger * 26) * 0.14;
      sx = 0.92;
      sy = 0.88;
    } else if (lift > 0) {
      sx = 0.94 + 0.08 * Math.sin((1 - target.hopTime / target.hopDuration) * Math.PI);
      sy = 1.08 - 0.12 * Math.sin((1 - target.hopTime / target.hopDuration) * Math.PI);
    }
    bodyGroup.scale.set(sx, sy, sx);
    const corePulse = 1 + 0.14 * Math.sin(time * 4.2 + phase);
    core.scale.setScalar(corePulse);

    const distanceToHero = this.enemies?.heroController
      ? Math.hypot(target.x - this.enemies.heroController.x, target.z - this.enemies.heroController.z)
      : 3;
    rimMaterial.opacity = 0.14 + 0.14 * Math.min(1, distanceToHero / 6);

    const telegraph = target.alive && target.telegraph > 0.01 ? target.telegraph : 0;
    ring.visible = telegraph > 0.01;
    if (ring.visible) {
      ringMaterial.opacity = telegraph * 0.8;
      ring.scale.setScalar((0.86 + 0.22 * telegraph) * (1 + 0.07 * Math.sin(time * 20 + phase)));
      ring.rotation.z = time * 1.1;
    }
    eyes.scale.setScalar(1 + 0.45 * telegraph);

    flash.visible = target.hitFlash > 0.01;
    flashMaterial.opacity = Math.min(1, target.hitFlash) * 0.65;
    flash.scale.setScalar(0.86 + target.hitFlash * 0.24);
  }

  sync(time = this.time) {
    this.time = time;
    const seen = new Set();
    for (const target of this.combat.targets.values()) {
      if (target.kind === 'dummy') continue;
      seen.add(target.id);
      let view = this.views.get(target.id);
      if (!view) {
        if (target.kind === 'rat') view = this.#createRatView(target);
        else if (target.kind === 'slime') view = this.#createSlimeView(target);
        else view = this.#createView(target);
        this.views.set(target.id, view);
      }
      if (target.kind === 'rat') this.#syncRat(view, target, time);
      else if (target.kind === 'slime') this.#syncSlime(view, target, time);
      else this.#syncSkeleton(view, target, time);
    }
    for (const [id, view] of this.views) {
      if (!seen.has(id)) {
        this.group.remove(view.root);
        view.rimMaterial.dispose();
        view.ringMaterial.dispose();
        view.flashMaterial.dispose();
        view.ring.geometry.dispose();
        view.flash.geometry.dispose();
        this.views.delete(id);
      }
    }
  }
}
