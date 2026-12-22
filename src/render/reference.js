import * as THREE from 'three';

// Temporary unlit geometry for T04. T05 applies real materials and T06 replaces
// this with the prop kit and room builder.
export function createReferenceScene() {
  const group = new THREE.Group();
  group.name = 'ReferenceScene';

  const addBox = (size, position, color) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size[0], size[1], size[2]),
      new THREE.MeshBasicMaterial({ color }),
    );
    mesh.position.set(position[0], position[1], position[2]);
    group.add(mesh);
    return mesh;
  };

  // Floor slab.
  addBox([12, 0.5, 9], [0, -0.25, 0], 0x3b3f47);

  // Far walls.
  addBox([12, 2.2, 0.45], [0, 1.1, -4.28], 0x4a4d55);
  addBox([0.45, 2.2, 8.1], [-5.78, 1.1, 0], 0x454850);

  // Pillars, crates, and a low barricade to make the isometric depth readable.
  for (const x of [-3.6, 3.6]) {
    for (const z of [-2.2, 2.0]) {
      addBox([0.8, 2.4, 0.8], [x, 1.2, z], 0x6a6258);
      addBox([1.05, 0.25, 1.05], [x, 2.5, z], 0x777066);
    }
  }

  addBox([1.2, 1.0, 1.2], [1.8, 0.5, 2.3], 0x8a623c);
  addBox([0.9, 0.9, 0.9], [0.5, 0.45, 2.8], 0x735234);
  addBox([2.4, 0.8, 0.5], [-1.4, 0.4, -2.7], 0x5a5249);
  addBox([0.45, 1.7, 0.45], [2.9, 0.85, -1.6], 0x777066);
  addBox([0.45, 1.7, 0.45], [4.2, 0.85, -1.6], 0x777066);

  return group;
}
