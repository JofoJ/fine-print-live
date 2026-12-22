import * as THREE from 'three';

// Temporary room for T05. T06 replaces this with the prop kit and room builder;
// T07 replaces the temporary lights with the real torch/room-flame rig.
function repeatBoxUVs(geometry, u, v) {
  const uv = geometry.getAttribute('uv');
  if (!uv) return geometry;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  }
  uv.needsUpdate = true;
  return geometry;
}

export function createReferenceScene(materials) {
  const group = new THREE.Group();
  group.name = 'ReferenceScene';

  const addBox = (size, position, materialName, { uv = [1, 1], rotation = null, castShadow = true } = {}) => {
    const geometry = repeatBoxUVs(new THREE.BoxGeometry(size[0], size[1], size[2]), uv[0], uv[1]);
    const mesh = new THREE.Mesh(geometry, materials.get(materialName));
    mesh.position.set(position[0], position[1], position[2]);
    if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Flagstone floor slab and block walls.
  addBox([12, 0.5, 9], [0, -0.25, 0], 'flagstone', { uv: [3, 2], castShadow: false });
  addBox([12, 2.2, 0.45], [0, 1.1, -4.28], 'stoneWall', { uv: [4, 1] });
  addBox([0.45, 2.2, 8.1], [-5.78, 1.1, 0], 'stoneWall', { uv: [3, 1] });

  // Pillars with lighter caps.
  for (const x of [-3.6, 3.6]) {
    for (const z of [-2.2, 2.0]) {
      addBox([0.8, 2.4, 0.8], [x, 1.2, z], 'stoneWall', { uv: [1, 2] });
      addBox([1.05, 0.25, 1.05], [x, 2.52, z], 'stoneLight');
    }
  }

  // Wooden crates and a low barricade.
  addBox([1.2, 1.0, 1.2], [1.8, 0.5, 2.3], 'wood');
  addBox([0.9, 0.9, 0.9], [0.5, 0.45, 2.8], 'wood');
  addBox([2.4, 0.8, 0.5], [-1.4, 0.4, -2.7], 'wood', { uv: [2, 1] });

  // Iron-barred cell: two posts, a top rail, and vertical bars.
  addBox([0.3, 2.1, 0.3], [2.9, 1.05, -1.6], 'stoneWall', { uv: [1, 2] });
  addBox([0.3, 2.1, 0.3], [4.2, 1.05, -1.6], 'stoneWall', { uv: [1, 2] });
  addBox([1.6, 0.16, 0.16], [3.55, 1.72, -1.6], 'iron', { uv: [2, 1] });
  for (const x of [3.2, 3.55, 3.9]) {
    addBox([0.11, 1.75, 0.11], [x, 0.88, -1.6], 'iron', { uv: [1, 2] });
  }

  // Hanging banner on the back wall.
  const banner = new THREE.Mesh(
    repeatBoxUVs(new THREE.PlaneGeometry(1.05, 1.85, 1, 2), 1, 1),
    materials.get('cloth'),
  );
  banner.name = 'ReferenceBanner';
  banner.position.set(0.2, 1.45, -4.02);
  banner.castShadow = true;
  banner.receiveShadow = true;
  group.add(banner);

  // Cobweb in the back-left corner.
  const web = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), materials.getBasic('cobweb'));
  web.name = 'ReferenceCobweb';
  web.position.set(-4.6, 1.55, -4.03);
  group.add(web);

  // A puddle catching the light on the flagstones.
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.25, 28), materials.get('puddle'));
  puddle.name = 'ReferencePuddle';
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(-2.1, 0.015, 1.25);
  puddle.scale.set(1.35, 0.85, 1);
  puddle.renderOrder = 1;
  group.add(puddle);

  // Temporary light rig so the matte materials are visible before T07.
  const lights = new THREE.Group();
  lights.name = 'ReferenceLights';
  lights.add(new THREE.AmbientLight(0x8b98b0, 2.1));
  const key = new THREE.DirectionalLight(0xffd3a0, 4.6);
  key.position.set(6, 10, 5);
  lights.add(key);
  const cold = new THREE.DirectionalLight(0x6e8fc4, 1.4);
  cold.position.set(-7, 5, -4);
  lights.add(cold);
  group.add(lights);

  return group;
}
