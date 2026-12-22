// Procedural prop kit. Every function adds geometry to a StaticMeshBuilder and
// returns collision descriptors for the world collision layer (or null for
// purely decorative pieces). Positions are world-space X/Z on the floor (y = 0).

const TAU = Math.PI * 2;

function rotateLocal(lx, lz, rotationY) {
  const c = Math.cos(rotationY);
  const s = Math.sin(rotationY);
  return [lx * c + lz * s, -lx * s + lz * c];
}

function boxCollider(x, z, halfX, halfZ) {
  return { type: 'box', x, z, halfX, halfZ };
}

export function addPillar(builder, x, z, {
  height = 2.6,
  size = 0.8,
  material = 'stoneWall',
  capMaterial = 'stoneLight',
} = {}) {
  const base = size + 0.24;
  builder.addBox(material, [base, 0.2, base], [x, 0.1, z], { uvScale: [1, 1] });
  const shaftHeight = Math.max(0.4, height - 0.4);
  builder.addBox(material, [size, shaftHeight, size], [x, 0.2 + shaftHeight / 2, z], { uvScale: [1, 2] });
  builder.addBox(capMaterial, [base, 0.2, base], [x, height - 0.1, z], { uvScale: [1, 1] });
  return boxCollider(x, z, base / 2, base / 2);
}

export function addCrate(builder, x, z, {
  size = 1,
  rotation = 0,
  baseY = 0,
  material = 'wood',
  bandMaterial = 'iron',
  collider = true,
} = {}) {
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);
  const y = baseY;

  builder.addBox(material, [size, size, size], [x, y + size / 2, z], {
    rotation: [0, rotation, 0],
    uvScale: [1, 1],
  });

  // Top and bottom frames.
  for (const fy of [0.04, size - 0.04]) {
    builder.addBox(material, [size + 0.07, 0.08, size + 0.07], [x, y + fy, z], {
      rotation: [0, rotation, 0],
      uvScale: [1, 1],
    });
  }

  // Corner posts.
  const offset = size / 2 - 0.035;
  for (const lx of [-offset, offset]) {
    for (const lz of [-offset, offset]) {
      const [wx, wz] = rotateLocal(lx, lz, rotation);
      builder.addBox(material, [0.11, size + 0.02, 0.11], [x + wx, y + size / 2, z + wz], {
        rotation: [0, rotation, 0],
        uvScale: [1, 1],
      });
    }
  }

  // A single iron strap across the front and back faces.
  const strap = size * 0.92;
  for (const side of [-1, 1]) {
    const [wx, wz] = rotateLocal(0, side * (size / 2 + 0.025), rotation);
    builder.addBox(bandMaterial, [strap, 0.09, 0.04], [x + wx, y + size * 0.62, z + wz], {
      rotation: [0, rotation, 0],
      uvScale: [1, 1],
    });
  }

  if (!collider || baseY > 0.001) return null;
  const half = (size / 2 + 0.035) * (Math.abs(c) + Math.abs(s));
  return boxCollider(x, z, half, half);
}

export function addBarrel(builder, x, z, {
  scale = 1,
  material = 'wood',
  hoopMaterial = 'iron',
  rotation = 0,
} = {}) {
  const radiusTop = 0.33 * scale;
  const radiusBottom = 0.4 * scale;
  const height = 0.95 * scale;
  builder.addCylinder(material, radiusTop, radiusBottom, height, 10, [x, height / 2, z], {
    rotation: [0, rotation, 0],
    uvScale: [2, 1],
  });
  for (const fraction of [0.27, 0.72]) {
    builder.addCylinder(hoopMaterial, radiusBottom * 1.045, radiusBottom * 1.045, 0.065 * scale, 10, [
      x,
      height * fraction,
      z,
    ], { rotation: [0, rotation, 0] });
  }
  // Raised lid rim.
  builder.addCylinder(material, radiusTop * 0.9, radiusTop * 0.9, 0.04 * scale, 10, [
    x,
    height + 0.015 * scale,
    z,
  ], { rotation: [0, rotation, 0], uvScale: [1, 1] });
  return { type: 'circle', x, z, radius: radiusBottom * 1.05 };
}

export function addBanner(builder, x, y, z, {
  width = 1.1,
  height = 1.9,
  rotationY = 0,
  material = 'cloth',
} = {}) {
  builder.addPlane(material, width, height, [x, y, z], {
    rotation: [0, rotationY, 0],
    widthSegments: 1,
    heightSegments: 3,
    uvScale: [1, 1],
    castShadow: true,
    receiveShadow: true,
  });
  // Hanging rod just above the cloth.
  builder.addBox('wood', [width + 0.26, 0.075, 0.075], [x, y + height / 2 + 0.045, z], {
    rotation: [0, rotationY, 0],
    uvScale: [1, 1],
  });
  return null;
}

export function addCellBars(builder, x, z, {
  width = 3,
  height = 2,
  depth = 0.46,
  rotationY = 0,
  spacing = 0.42,
  recess = true,
  material = 'stoneWall',
  ironMaterial = 'iron',
} = {}) {
  const c = Math.cos(rotationY);
  const s = Math.sin(rotationY);
  const place = (lx, ly, lz) => {
    const [wx, wz] = rotateLocal(lx, lz, rotationY);
    return [x + wx, ly, z + wz];
  };

  if (recess) {
    builder.addBox('stoneDark', [width, height, 0.12], place(0, height / 2, -depth / 2), {
      rotation: [0, rotationY, 0],
      uvScale: [2, 1],
    });
  }

  for (const side of [-1, 1]) {
    builder.addBox(material, [0.3, height + 0.2, 0.36], place(side * (width / 2), (height + 0.2) / 2, 0), {
      rotation: [0, rotationY, 0],
      uvScale: [1, 2],
    });
  }

  for (const railY of [0.1, height - 0.05]) {
    builder.addBox(ironMaterial, [width + 0.3, 0.11, 0.13], place(0, railY, 0), {
      rotation: [0, rotationY, 0],
      uvScale: [2, 1],
    });
  }

  const barCount = Math.max(2, Math.floor(width / spacing) - 1);
  for (let i = 1; i <= barCount; i += 1) {
    const lx = -width / 2 + (width * i) / (barCount + 1);
    builder.addBox(ironMaterial, [0.09, height, 0.09], place(lx, height / 2, 0), {
      rotation: [0, rotationY, 0],
      uvScale: [1, 2],
    });
  }

  const halfW = width / 2 + 0.15;
  const halfD = 0.22;
  return boxCollider(
    x,
    z,
    Math.abs(c) * halfW + Math.abs(s) * halfD,
    Math.abs(s) * halfW + Math.abs(c) * halfD,
  );
}

export function addRubble(builder, x, z, {
  rng,
  count = 9,
  radius = 0.85,
  materials = null,
} = {}) {
  const palette = materials ?? ['stoneWall', 'stoneDark', 'stoneLight'];
  for (let i = 0; i < count; i += 1) {
    const angle = rng.float(0, TAU);
    const distance = radius * Math.sqrt(rng.next());
    const px = x + Math.cos(angle) * distance;
    const pz = z + Math.sin(angle) * distance;
    const w = rng.float(0.16, 0.48);
    const h = rng.float(0.12, 0.36);
    const d = rng.float(0.16, 0.44);
    builder.addBox(rng.pick(palette), [w, h, d], [px, h * 0.42, pz], {
      rotation: [rng.float(-0.25, 0.25), rng.float(0, TAU), rng.float(-0.25, 0.25)],
      uvScale: [0.6, 0.6],
    });
  }
  return null;
}

export function addCobweb(builder, x, y, z, {
  size = 2,
  rotationY = 0,
} = {}) {
  builder.addPlane('cobweb', size, size, [x, y, z], {
    kind: 'basic',
    rotation: [0, rotationY, 0],
    castShadow: false,
    receiveShadow: false,
    renderOrder: 3,
  });
  return null;
}

export function addBonePile(builder, x, z, {
  rng,
  rotationY = 0,
} = {}) {
  const offsets = [
    [0, 0, 4],
    [0.3, -0.16, 2],
    [-0.24, 0.22, 2],
  ];
  for (let i = 0; i < offsets.length; i += 1) {
    const [lx, lz, sticks] = offsets[i];
    const [wx, wz] = rotateLocal(lx, lz, rotationY);
    addBones(builder, x + wx, z + wz, {
      rng,
      rotationY: rotationY + i * 1.37,
      skull: i < 2,
      sticks,
    });
  }
  return null;
}

export function addFloorGrate(builder, x, z, {
  size = 0.95,
  rotation = 0,
} = {}) {
  builder.addBox('stoneDark', [size * 0.82, 0.035, size * 0.82], [x, 0.018, z], {
    rotation: [0, rotation, 0],
    castShadow: false,
    receiveShadow: true,
  });
  const frame = size * 0.92;
  for (const side of [-1, 1]) {
    const [wx, wz] = rotateLocal(0, side * frame * 0.46, rotation);
    builder.addBox('iron', [frame, 0.055, 0.085], [x + wx, 0.045, z + wz], {
      rotation: [0, rotation, 0],
      castShadow: false,
      receiveShadow: true,
    });
    const [hx, hz] = rotateLocal(side * frame * 0.46, 0, rotation);
    builder.addBox('iron', [0.085, 0.055, frame], [x + hx, 0.045, z + hz], {
      rotation: [0, rotation, 0],
      castShadow: false,
      receiveShadow: true,
    });
  }
  const bars = 4;
  for (let i = 1; i <= bars; i += 1) {
    const lx = -frame * 0.5 + (frame * i) / (bars + 1);
    const [wx, wz] = rotateLocal(lx, 0, rotation);
    builder.addBox('iron', [0.055, 0.05, frame * 0.86], [x + wx, 0.05, z + wz], {
      rotation: [0, rotation, 0],
      castShadow: false,
      receiveShadow: true,
    });
  }
  return null;
}

export function addForgeBed(builder, x, z, {
  size = 0.95,
  rotation = 0,
} = {}) {
  builder.addBox('iron', [size, 0.09, size], [x, 0.045, z], {
    rotation: [0, rotation, 0],
    castShadow: false,
    receiveShadow: true,
  });
  builder.addBox('emberForge', [size * 0.72, 0.055, size * 0.72], [x, 0.1, z], {
    kind: 'basic',
    rotation: [0, rotation, 0],
    castShadow: false,
    receiveShadow: false,
    renderOrder: 2,
  });
  for (const side of [-1, 1]) {
    const [wx, wz] = rotateLocal(0, side * size * 0.26, rotation);
    builder.addBox('iron', [size * 0.86, 0.06, 0.085], [x + wx, 0.125, z + wz], {
      rotation: [0, rotation, 0],
      castShadow: false,
      receiveShadow: true,
    });
  }
  for (const side of [-1, 1]) {
    const [wx, wz] = rotateLocal(side * size * 0.26, 0, rotation);
    builder.addBox('iron', [0.085, 0.06, size * 0.86], [x + wx, 0.13, z + wz], {
      rotation: [0, rotation, 0],
      castShadow: false,
      receiveShadow: true,
    });
  }
  return { x, z, kind: 'forge' };
}

export function addBones(builder, x, z, {
  rng,
  rotationY = 0,
  skull = true,
  sticks = null,
} = {}) {
  const place = (lx, ly, lz) => {
    const [wx, wz] = rotateLocal(lx, lz, rotationY);
    return [x + wx, ly, z + wz];
  };

  if (skull) {
    builder.addSphere('bone', 0.17, place(0, 0.16, 0), {
      rotation: [0, rotationY, 0],
      scale: [1, 0.95, 1.06],
      uvScale: [1, 1],
    });
    builder.addBox('bone', [0.19, 0.085, 0.15], place(0, 0.055, 0.08), {
      rotation: [0, rotationY, 0],
    });
    for (const side of [-1, 1]) {
      builder.addBox('stoneDark', [0.048, 0.055, 0.03], place(side * 0.064, 0.195, 0.148), {
        rotation: [0, rotationY, 0],
      });
    }
    builder.addBox('stoneDark', [0.03, 0.04, 0.025], place(0, 0.125, 0.158), {
      rotation: [0, rotationY, 0],
    });
  }

  const count = sticks ?? rng.int(3, 5);
  for (let i = 0; i < count; i += 1) {
    const lx = rng.float(-0.55, 0.55);
    const lz = rng.float(-0.35, 0.35);
    const length = rng.float(0.3, 0.62);
    const [wx, wz] = place(lx, 0.045, lz);
    builder.addCylinder('bone', 0.033, 0.028, length, 6, [wx, 0.045, wz], {
      rotation: [Math.PI / 2, rng.float(0, TAU), rng.float(-0.35, 0.35)],
    });
  }
  return null;
}

export function addPuddle(builder, x, z, {
  radius = 1.25,
  scaleX = 1.4,
  scaleZ = 0.9,
  rotation = 0,
} = {}) {
  builder.addCircle('puddle', radius, 28, [x, 0.016, z], {
    rotation: [-Math.PI / 2, 0, rotation],
    scale: [scaleX, scaleZ, 1],
    castShadow: false,
    receiveShadow: true,
    renderOrder: 2,
  });
  return null;
}

export function addBrazier(builder, x, z, {
  height = 0.95,
  radius = 0.42,
  rotation = 0,
  material = 'iron',
} = {}) {
  // Tripod legs and a low brace ring.
  for (let i = 0; i < 3; i += 1) {
    const angle = rotation + (i / 3) * TAU;
    builder.addCylinder(material, 0.032, 0.042, 0.66, 6, [
      x + Math.cos(angle) * 0.24,
      0.33,
      z + Math.sin(angle) * 0.24,
    ], { rotation: [0, -angle, 0.1] });
  }
  builder.addCylinder(material, 0.24, 0.24, 0.055, 10, [x, 0.32, z]);
  builder.addCylinder(material, 0.065, 0.08, 0.34, 8, [x, 0.66, z]);

  // Bowl and glowing coals.
  const bowlY = height - 0.13;
  builder.addCylinder(material, radius, radius * 0.52, 0.26, 12, [x, bowlY, z], { uvScale: [1, 1] });
  builder.addCylinder(material, radius * 1.04, radius * 1.04, 0.055, 12, [x, height + 0.005, z], {
    uvScale: [1, 1],
  });
  builder.addCylinder('emberForge', radius * 0.82, radius * 0.72, 0.06, 12, [x, height + 0.035, z], {
    kind: 'basic',
    castShadow: false,
    receiveShadow: false,
  });

  return {
    collider: { type: 'circle', x, z, radius: radius + 0.04 },
    flame: { x, y: height + 0.1, z, kind: 'brazier', scale: 1.02 },
  };
}

/**
 * Iron wall bracket + wooden torch. (x, y, z) is the flame origin; the bracket
 * extends back toward the wall along local -Z. rotationY = 0 faces +Z.
 */
export function addWallTorchFixture(builder, x, y, z, { rotationY = 0, scale = 0.72 } = {}) {
  const place = (lx, ly, lz) => {
    const [wx, wz] = rotateLocal(lx, lz, rotationY);
    return [x + wx, ly, z + wz];
  };

  builder.addBox('iron', [0.18, 0.36, 0.06], place(0, y - 0.2, -0.24), {
    rotation: [0, rotationY, 0],
  });
  builder.addBox('iron', [0.06, 0.06, 0.3], place(0, y - 0.2, -0.1), {
    rotation: [0, rotationY, 0],
  });
  builder.addCylinder('iron', 0.1, 0.07, 0.13, 8, place(0, y - 0.12, -0.02), {
    rotation: [0, rotationY, 0],
  });
  builder.addCylinder('wood', 0.035, 0.045, 0.42, 6, place(0, y - 0.38, -0.03), {
    rotation: [0.18, rotationY, 0],
    uvScale: [1, 1],
  });
  builder.addSphere('emberForge', 0.065, place(0, y - 0.075, -0.02), {
    kind: 'basic',
    castShadow: false,
    receiveShadow: false,
    scale: [1, 0.7, 1],
  });

  return { flame: { x, y, z, kind: 'wall', scale } };
}

export function addFloorSlab(builder, width, depth, { x = 0, z = 0, uvScale = null } = {}) {
  builder.addBox('flagstone', [width, 0.5, depth], [x, -0.25, z], {
    uvScale: uvScale ?? [width / 4, depth / 4],
    castShadow: false,
    receiveShadow: true,
  });
}

export function addWallBlock(builder, {
  x = 0,
  z = 0,
  width = 4,
  height = 2.6,
  depth = 0.45,
  material = 'stoneWall',
  capMaterial = 'stoneLight',
  rotationY = 0,
  cap = true,
} = {}) {
  builder.addBox(material, [width, height, depth], [x, height / 2, z], {
    rotation: [0, rotationY, 0],
    uvScale: [Math.max(1, width / 3), Math.max(1, height / 2.6)],
  });
  if (cap && height > 0.8) {
    builder.addBox(capMaterial, [width + 0.06, 0.12, depth + 0.1], [x, height + 0.06, z], {
      rotation: [0, rotationY, 0],
    });
  }
  return null;
}
