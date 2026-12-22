import * as THREE from 'three';

function mesh(geometry, material, position = [0, 0, 0], { castShadow = true } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(position[0], position[1], position[2]);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  return m;
}

/**
 * Visuals for combat targets (T17 training dummies). T19 extends this with
 * skeletons, rats, slimes, and bosses.
 */
export class CombatView {
  constructor({ combat, materials, scene }) {
    this.combat = combat;
    this.materials = materials;
    this.group = new THREE.Group();
    this.group.name = 'CombatTargets';
    this.views = new Map();
    if (scene) scene.add(this.group);
  }

  #createDummyView(target) {
    const mat = this.materials;
    const root = new THREE.Group();
    root.name = `DummyView:${target.id}`;

    root.add(mesh(new THREE.BoxGeometry(0.56, 0.12, 0.56), mat.get('stoneLight'), [0, 0.06, 0]));
    root.add(mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.02, 8), mat.get('wood'), [0, 0.57, 0]));
    root.add(mesh(new THREE.BoxGeometry(0.92, 0.11, 0.11), mat.get('wood'), [0, 0.9, 0]));
    root.add(mesh(new THREE.SphereGeometry(0.2, 9, 7), mat.get('cloth'), [0, 1.25, 0]));
    root.add(mesh(new THREE.BoxGeometry(0.46, 0.46, 0.05), mat.get('cloth'), [0, 0.98, 0.1]));
    root.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 10), mat.get('gold'), [0, 0.98, 0.13], {
      castShadow: false,
    }));
    root.rotation.y = target.id.endsWith('0') ? 0.3 : 0.1;

    const flashMaterial = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.64, 10, 8), flashMaterial);
    flash.position.set(0, 0.86, 0);
    flash.visible = false;
    flash.castShadow = false;
    root.add(flash);

    this.group.add(root);
    return { root, flash, flashMaterial };
  }

  sync() {
    const seen = new Set();
    for (const target of this.combat.targets.values()) {
      if (target.kind !== 'dummy') continue;
      seen.add(target.id);
      let view = this.views.get(target.id);
      if (!view) {
        view = this.#createDummyView(target);
        this.views.set(target.id, view);
      }
      view.root.position.set(target.x, 0, target.z);
      view.root.visible = target.alive;
      view.root.rotation.z = target.stagger > 0 ? Math.sin(target.stagger * 28) * 0.09 : 0;
      view.flash.visible = target.hitFlash > 0.01;
      view.flashMaterial.opacity = Math.min(1, target.hitFlash) * 0.75;
      view.flash.scale.setScalar(0.85 + target.hitFlash * 0.25);
    }
    for (const [id, view] of this.views) {
      if (!seen.has(id)) {
        this.group.remove(view.root);
        view.flashMaterial.dispose();
        this.views.delete(id);
      }
    }
  }
}
