// A stone house from the coast and its surroundings. It is scenery: the model
// house of the tour and the view through the opening gate.
import * as T from "three";
import { random, type Surface } from "../forge/textures";

type Surfaces = Record<"hammered" | "stonework" | "paving" | "plaster" | "tiles" | "grass", Surface>;

/** Metres of world covered by one repeat of each drawing. */
const span = { stonework: 2.2, paving: 2.6, plaster: 1.6, tiles: 1.5, hammered: 1, grass: 2.4 };

export function createMaterials(surface: Surfaces) {
  const from = (name: keyof typeof span, extra: T.MeshStandardMaterialParameters = {}) =>
    new T.MeshStandardMaterial({
      map: surface[name].map ?? null,
      normalMap: surface[name].normalMap,
      roughness: 0.92,
      metalness: 0,
      ...extra,
    });
  return {
    stone: from("stonework"),
    paving: from("paving", { roughness: 0.8 }),
    plaster: from("plaster"),
    tiles: from("tiles", { roughness: 0.75, side: T.DoubleSide }),
    grass: from("grass", { roughness: 1 }),
    cap: from("plaster", { map: null, color: "#b8ad98" }),
    wood: new T.MeshStandardMaterial({ color: "#5a3a22", roughness: 0.6 }),
    shutter: new T.MeshStandardMaterial({ color: "#3f4d44", roughness: 0.6 }),
    clay: new T.MeshStandardMaterial({ color: "#9a5134", roughness: 0.85 }),
    cypress: new T.MeshStandardMaterial({ color: "#233825", roughness: 0.9, flatShading: true }),
    olive: new T.MeshStandardMaterial({ color: "#788262", roughness: 0.8, flatShading: true }),
    bark: new T.MeshStandardMaterial({ color: "#4a3a2c", roughness: 1 }),
    glass: new T.MeshStandardMaterial({
      color: "#10151c",
      roughness: 0.12,
      metalness: 0.6,
      emissive: "#ffab52",
      emissiveIntensity: 1,
    }),
    lamp: new T.MeshStandardMaterial({ color: "#2a1c0c", emissive: "#ffb765", emissiveIntensity: 2.6 }),
    iron: new T.MeshStandardMaterial({
      color: "#2a2d31",
      metalness: 0.82,
      roughness: 0.6,
      normalMap: surface.hammered.normalMap,
      roughnessMap: surface.hammered.roughnessMap ?? null,
    }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;

function solid(geometry: T.BufferGeometry, material: T.Material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A box whose texture keeps its real size on every face. `y` is its underside. */
export function block(
  width: number,
  height: number,
  depth: number,
  material: T.Material,
  x = 0,
  y = 0,
  z = 0,
  tile = span.stonework,
) {
  const geometry = new T.BoxGeometry(width, height, depth);
  const uv = geometry.getAttribute("uv") as T.BufferAttribute;
  // Faces come as right, left, top, bottom, front, back.
  const faces = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
  faces.forEach(([u, v], face) => {
    for (let i = face * 4; i < face * 4 + 4; i++)
      uv.setXY(i, (uv.getX(i) * u) / tile + face * 0.31, (uv.getY(i) * v) / tile);
  });
  return solid(geometry, material, x, y + height / 2, z);
}

/** Four tiled slopes meeting at a short ridge. */
function hipRoof(width: number, depth: number, rise: number) {
  const w = width / 2,
    d = depth / 2,
    ridge = Math.max(0, w - d);
  const a = [-w, 0, d],
    b = [w, 0, d],
    c = [w, 0, -d],
    e = [-w, 0, -d],
    l = [-ridge, rise, 0],
    r = [ridge, rise, 0];
  const positions: number[] = [],
    uvs: number[] = [];
  const slope = Math.hypot(d, rise);
  const face = (points: number[][], along: 0 | 2) => {
    for (const p of points) {
      positions.push(...p);
      uvs.push(p[along] / span.tiles, (p[1] / rise) * (slope / span.tiles));
    }
  };
  face([a, b, r, a, r, l], 0);
  face([c, e, l, c, l, r], 0);
  face([b, c, r], 2);
  face([e, a, l], 2);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return geometry;
}

/** A window facing +z, with stone sill, frame and open shutters. */
function window_(material: Materials, x: number, y: number, z: number, width = 0.52, height = 0.72) {
  const group = new T.Group();
  group.add(
    block(width + 0.14, height + 0.14, 0.05, material.cap, 0, -0.07, 0),
    block(width, height, 0.03, material.glass, 0, 0, 0.03),
    block(0.03, height, 0.03, material.wood, 0, 0, 0.05),
    block(width, 0.03, 0.03, material.wood, 0, height * 0.55, 0.05),
    block(width + 0.2, 0.05, 0.14, material.cap, 0, -0.1, 0.06),
  );
  for (const side of [-1, 1])
    group.add(block(width * 0.42, height + 0.04, 0.035, material.shutter, side * (width * 0.73 + 0.07), -0.02, 0.02));
  group.position.set(x, y, z);
  return group;
}

export const houseSize = { width: 5.4, depth: 3.2, floor: 1.55, upper: 1.4 };

/** The house, standing on the ground at the origin and facing +z. */
export function house(material: Materials) {
  const { width, depth, floor, upper } = houseSize;
  const group = new T.Group();
  const front = depth / 2;
  group.add(
    block(width, floor, depth, material.stone),
    block(width + 0.08, 0.1, depth + 0.08, material.cap, 0, floor),
    block(width - 0.1, upper, depth - 0.1, material.plaster, 0, floor + 0.1, 0, span.plaster),
    block(width + 0.1, 0.12, depth + 0.1, material.cap, 0, floor + upper + 0.1),
  );
  const roof = solid(hipRoof(width + 0.55, depth + 0.55, 1.05), material.tiles, 0, floor + upper + 0.22);
  group.add(roof, block(0.34, 0.72, 0.34, material.stone, -1.5, floor + upper + 0.55, -0.45));
  group.add(block(0.44, 0.07, 0.44, material.cap, -1.5, floor + upper + 1.27, -0.45));

  // Front door in a stone arch.
  const arch = new T.Shape();
  arch.moveTo(-0.45, 0);
  arch.lineTo(-0.45, 0.86);
  arch.absarc(0, 0.86, 0.45, Math.PI, 0, true);
  arch.lineTo(0.45, 0);
  arch.lineTo(-0.45, 0);
  const door = new T.ExtrudeGeometry(arch, { depth: 0.06, bevelEnabled: false });
  const surround = new T.ExtrudeGeometry(arch, { depth: 0.03, bevelEnabled: false });
  group.add(solid(surround.scale(1.2, 1.09, 1), material.cap, -0.6, 0, front - 0.005));
  group.add(solid(door, material.wood, -0.6, 0, front - 0.02));
  group.add(solid(new T.SphereGeometry(0.035, 10, 8), material.iron, -0.42, 0.66, front + 0.06));

  for (const x of [-2, 0.8, 1.95]) group.add(window_(material, x, 0.55, front));
  for (const x of [-1.8, 1.65]) group.add(window_(material, x, floor + 0.42, front - 0.05));
  // Tall door onto the balcony.
  group.add(window_(material, -0.1, floor + 0.14, front - 0.05, 0.66, 1.02));
  // Windows on the sides.
  for (const side of [-1, 1]) {
    const pane = window_(material, side * (width / 2 - (side > 0 ? 0 : 0)), 0.55, -0.3);
    pane.rotation.y = (side * Math.PI) / 2;
    const upperPane = window_(material, side * (width / 2 - 0.05), floor + 0.42, -0.3);
    upperPane.rotation.y = (side * Math.PI) / 2;
    group.add(pane, upperPane);
  }
  return group;
}

/** Many small leaves, placed by `where` and turned every way. */
function foliage(material: T.Material, count: number, size: number, next: () => number, where: (i: number) => T.Vector3) {
  const leafShape = new T.OctahedronGeometry(size, 0);
  leafShape.scale(0.42, 1, 0.16);
  const mesh = new T.InstancedMesh(leafShape, material, count);
  const place = new T.Object3D(),
    shade = new T.Color();
  for (let i = 0; i < count; i++) {
    place.position.copy(where(i));
    place.rotation.set((next() - 0.5) * 1.6, next() * Math.PI * 2, (next() - 0.5) * 1.6);
    place.scale.setScalar(0.7 + next() * 0.6);
    place.updateMatrix();
    mesh.setMatrixAt(i, place.matrix);
    mesh.setColorAt(i, shade.setScalar(0.65 + next() * 0.6));
  }
  mesh.castShadow = true;
  return mesh;
}

export function cypress(material: Materials, height: number, seed: number) {
  const next = random(seed);
  const radius = (t: number) => Math.sin(Math.pow(t, 0.62) * Math.PI) * height * 0.12 + 0.02;
  const group = new T.Group();
  const core = new T.LatheGeometry(
    Array.from({ length: 12 }, (_, i) => new T.Vector2(radius(i / 11) * 0.7, (i / 11) * height * 0.96)),
    9,
  );
  group.add(solid(core, material.cypress));
  group.add(
    foliage(material.cypress, Math.round(height * 420), 0.085, next, () => {
      const t = next(),
        angle = next() * Math.PI * 2,
        r = radius(t) * (0.72 + next() * 0.36);
      return new T.Vector3(Math.cos(angle) * r, t * height, Math.sin(angle) * r);
    }),
  );
  return group;
}

export function olive(material: Materials, seed: number) {
  const next = random(seed);
  const group = new T.Group();
  const limb = (points: [number, number, number][], thick: number) =>
    group.add(
      solid(new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), 10, thick, 7), material.bark),
    );
  limb([[0, 0, 0], [0.09, 0.4, 0], [-0.03, 0.8, 0.04]], 0.075);
  const crowns = Array.from({ length: 6 }, () => new T.Vector3((next() - 0.5) * 0.95, 1 + next() * 0.5, (next() - 0.5) * 0.8));
  for (const crown of crowns) limb([[0, 0.72, 0], [crown.x * 0.5, crown.y * 0.85, crown.z * 0.5], [crown.x, crown.y, crown.z]], 0.022);
  group.add(
    foliage(material.olive, 900, 0.062, next, (i) => {
      const crown = crowns[i % crowns.length];
      const out = new T.Vector3(next() - 0.5, next() - 0.5, next() - 0.5).normalize();
      return out.multiplyScalar(0.34 * Math.cbrt(next())).add(crown);
    }),
  );
  return group;
}

/** A clay pot with something clipped growing in it. */
export function pot(material: Materials) {
  const group = new T.Group();
  const profile = [
    [0, 0],
    [0.12, 0],
    [0.19, 0.24],
    [0.21, 0.26],
    [0.21, 0.31],
    [0.17, 0.31],
  ].map(([x, y]) => new T.Vector2(x, y));
  group.add(solid(new T.LatheGeometry(profile, 18), material.clay));
  group.add(solid(new T.IcosahedronGeometry(0.19, 1), material.olive, 0, 0.42));
  return group;
}

let glowDrawing: T.CanvasTexture | undefined;
/** A soft round light, for lamps. */
export function glowSprite(size: number, color: string) {
  if (!glowDrawing) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d")!;
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(255,255,255,0.9)");
    gradient.addColorStop(0.25, "rgba(255,255,255,0.28)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    glowDrawing = new T.CanvasTexture(canvas);
  }
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: glowDrawing,
      color,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  sprite.scale.setScalar(size);
  return sprite;
}

/** A wrought-iron lantern with a lit pane, standing on y = 0. */
export function lantern(material: Materials) {
  const group = new T.Group();
  group.add(
    block(0.16, 0.03, 0.16, material.iron),
    block(0.11, 0.2, 0.11, material.lamp, 0, 0.03),
    block(0.18, 0.025, 0.18, material.iron, 0, 0.23),
  );
  for (const x of [-0.065, 0.065])
    for (const z of [-0.065, 0.065]) group.add(block(0.016, 0.21, 0.016, material.iron, x, 0.03, z));
  const hat = solid(new T.ConeGeometry(0.13, 0.11, 4), material.iron, 0, 0.31);
  hat.rotation.y = Math.PI / 4;
  group.add(hat, solid(new T.SphereGeometry(0.024, 10, 8), material.iron, 0, 0.385));
  const glow = glowSprite(0.95, "#ff9a3c");
  glow.position.y = 0.13;
  group.add(glow);
  return group;
}
