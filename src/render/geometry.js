import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function normalizeGeometry(source) {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  for (const name of Object.keys(geometry.attributes)) {
    if (name !== 'position' && name !== 'normal' && name !== 'uv') {
      geometry.deleteAttribute(name);
    }
  }
  if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
  if (!geometry.getAttribute('uv')) {
    const count = geometry.getAttribute('position').count;
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  }
  geometry.morphAttributes = {};
  return geometry;
}

function scaleUVs(geometry, u, v) {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  }
  uv.needsUpdate = true;
}

/**
 * Collects prop geometry into material buckets and merges each bucket into a
 * single static mesh. Keeps draw calls low and works for both the test room
 * and generated dungeon rooms.
 */
export class StaticMeshBuilder {
  constructor(materials) {
    this.materials = materials;
    this.buckets = new Map();
    this.addedCount = 0;
  }

  /**
   * Takes ownership of `source` and disposes it after baking a transformed copy.
   */
  add(materialName, source, {
    kind = 'mesh',
    position = [0, 0, 0],
    rotation = [0, 0, 0],
    scale = [1, 1, 1],
    uvScale = null,
    castShadow = true,
    receiveShadow = true,
    renderOrder = 0,
  } = {}) {
    const geometry = normalizeGeometry(source);
    source.dispose();
    if (uvScale) scaleUVs(geometry, uvScale[0], uvScale[1]);

    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(position[0], position[1], position[2]),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rotation[0], rotation[1], rotation[2])),
      new THREE.Vector3(scale[0], scale[1], scale[2]),
    );
    geometry.applyMatrix4(matrix);

    const key = [kind, materialName, castShadow ? 1 : 0, receiveShadow ? 1 : 0, renderOrder].join('|');
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { kind, materialName, castShadow, receiveShadow, renderOrder, geometries: [] };
      this.buckets.set(key, bucket);
    }
    bucket.geometries.push(geometry);
    this.addedCount += 1;
    return this;
  }

  addBox(materialName, size, position, options = {}) {
    return this.add(materialName, new THREE.BoxGeometry(size[0], size[1], size[2]), {
      ...options,
      position,
    });
  }

  addCylinder(materialName, radiusTop, radiusBottom, height, radialSegments, position, options = {}) {
    return this.add(
      materialName,
      new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegments),
      { ...options, position },
    );
  }

  addSphere(materialName, radius, position, options = {}) {
    return this.add(
      materialName,
      new THREE.SphereGeometry(radius, options.widthSegments ?? 10, options.heightSegments ?? 7),
      { ...options, position },
    );
  }

  addPlane(materialName, width, height, position, options = {}) {
    return this.add(
      materialName,
      new THREE.PlaneGeometry(width, height, options.widthSegments ?? 1, options.heightSegments ?? 1),
      { ...options, position },
    );
  }

  addCircle(materialName, radius, segments, position, options = {}) {
    return this.add(materialName, new THREE.CircleGeometry(radius, segments), {
      ...options,
      position,
    });
  }

  build(parent, name = 'StaticGeometry') {
    const group = new THREE.Group();
    group.name = name;
    const meshes = [];

    for (const bucket of this.buckets.values()) {
      if (bucket.geometries.length === 0) continue;
      const merged = mergeGeometries(bucket.geometries, false);
      for (const geometry of bucket.geometries) geometry.dispose();
      if (!merged) {
        throw new Error(`Failed to merge static geometry for ${bucket.materialName}`);
      }
      const material = bucket.kind === 'basic'
        ? this.materials.getBasic(bucket.materialName)
        : this.materials.get(bucket.materialName);
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = `${name}:${bucket.kind}:${bucket.materialName}`;
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      mesh.renderOrder = bucket.renderOrder;
      mesh.userData.materialName = bucket.materialName;
      mesh.userData.kind = bucket.kind;
      group.add(mesh);
      meshes.push(mesh);
    }

    this.buckets.clear();
    parent.add(group);
    return { group, meshes };
  }
}
