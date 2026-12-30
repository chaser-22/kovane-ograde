// An architect's model of a house and its yard: plain white card and plaster,
// so that the only thing with colour or weight on it is the ironwork.
import * as T from "three";

const card = (color: string, roughness = 0.95) => new T.MeshStandardMaterial({ color, roughness });

export function createMaterials() {
  return {
    wall: card("#f1eee6"),
    stone: card("#dcd6c9"),
    base: card("#cfc8b9"),
    ground: card("#e6e1d5"),
    paving: card("#d3cdbf"),
    roof: new T.MeshStandardMaterial({ color: "#a79e8d", roughness: 0.85, side: T.DoubleSide, flatShading: true }),
    glass: new T.MeshStandardMaterial({ color: "#5b6168", roughness: 0.2, metalness: 0.5 }),
    wood: card("#b9a98c", 0.7),
    leaf: new T.MeshStandardMaterial({ color: "#b9bcab", roughness: 1, flatShading: true }),
    iron: new T.MeshStandardMaterial({ color: "#222326", metalness: 0.55, roughness: 0.45 }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;

function solid(geometry: T.BufferGeometry, material: T.Material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A box; `y` is its underside. */
export function block(width: number, height: number, depth: number, material: T.Material, x = 0, y = 0, z = 0) {
  return solid(new T.BoxGeometry(width, height, depth), material, x, y + height / 2, z);
}

/** Four slopes meeting at a short ridge. */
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
  const geometry = new T.BufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([a, b, r, a, r, l, c, e, l, c, l, r, b, c, r, e, a, l].flat(), 3),
  );
  geometry.computeVertexNormals();
  return geometry;
}

/** A window facing +z: a sill, dark glass and one mullion. */
function window_(material: Materials, x: number, y: number, z: number, width = 0.52, height = 0.72) {
  const group = new T.Group();
  group.add(
    block(width, height, 0.03, material.glass, 0, 0, 0),
    block(0.028, height, 0.03, material.wall, 0, 0, 0.015),
    block(width + 0.16, 0.05, 0.14, material.stone, 0, -0.05, 0.05),
    block(width + 0.12, 0.05, 0.08, material.stone, 0, height, 0.02),
  );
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
    block(width + 0.08, 0.1, depth + 0.08, material.base, 0, floor),
    block(width - 0.1, upper, depth - 0.1, material.wall, 0, floor + 0.1),
    block(width + 0.1, 0.12, depth + 0.1, material.base, 0, floor + upper + 0.1),
  );
  group.add(solid(hipRoof(width + 0.55, depth + 0.55, 1.05), material.roof, 0, floor + upper + 0.22));
  group.add(block(0.34, 0.72, 0.34, material.wall, -1.5, floor + upper + 0.55, -0.45));

  // The arched front door.
  const arch = new T.Shape();
  arch.moveTo(-0.45, 0);
  arch.lineTo(-0.45, 0.86);
  arch.absarc(0, 0.86, 0.45, Math.PI, 0, true);
  arch.lineTo(0.45, 0);
  arch.lineTo(-0.45, 0);
  group.add(solid(new T.ExtrudeGeometry(arch, { depth: 0.04, bevelEnabled: false }), material.wood, -0.6, 0, front - 0.01));

  for (const x of [-2, 0.8, 1.95]) group.add(window_(material, x, 0.55, front));
  for (const x of [-1.8, 1.65]) group.add(window_(material, x, floor + 0.42, front - 0.05));
  group.add(window_(material, -0.1, floor + 0.14, front - 0.05, 0.66, 1.02));
  for (const side of [-1, 1]) {
    for (const [out, y] of [
      [width / 2, 0.55],
      [width / 2 - 0.05, floor + 0.42],
    ]) {
      const pane = window_(material, side * out, y, -0.3);
      pane.rotation.y = (side * Math.PI) / 2;
      group.add(pane);
    }
  }
  return group;
}

/** Trees as a model maker would cut them: a stem and a simple crown. */
export function cypress(material: Materials, height: number) {
  const group = new T.Group();
  const profile = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    return new T.Vector2(Math.sin(Math.pow(t, 0.62) * Math.PI) * height * 0.11 + 0.01, 0.18 + t * height);
  });
  group.add(solid(new T.LatheGeometry(profile, 8), material.leaf));
  group.add(block(0.07, 0.3, 0.07, material.wood));
  return group;
}

export function tree(material: Materials, size: number) {
  const group = new T.Group();
  group.add(solid(new T.CylinderGeometry(0.035, 0.05, 0.8, 8), material.wood, 0, 0.4));
  group.add(solid(new T.IcosahedronGeometry(0.55, 1), material.leaf, 0, 1.15));
  group.scale.setScalar(size);
  return group;
}

/** A round planter with a clipped ball in it. */
export function pot(material: Materials) {
  const group = new T.Group();
  group.add(solid(new T.CylinderGeometry(0.19, 0.14, 0.3, 16), material.base, 0, 0.15));
  group.add(solid(new T.IcosahedronGeometry(0.18, 1), material.leaf, 0, 0.42));
  return group;
}

/** A wrought-iron lantern standing on y = 0. */
export function lantern(material: Materials) {
  const group = new T.Group();
  group.add(
    block(0.16, 0.03, 0.16, material.iron),
    block(0.11, 0.2, 0.11, material.glass, 0, 0.03),
    block(0.18, 0.025, 0.18, material.iron, 0, 0.23),
  );
  for (const x of [-0.065, 0.065])
    for (const z of [-0.065, 0.065]) group.add(block(0.016, 0.21, 0.016, material.iron, x, 0.03, z));
  const hat = solid(new T.ConeGeometry(0.13, 0.11, 4), material.iron, 0, 0.31);
  hat.rotation.y = Math.PI / 4;
  group.add(hat);
  return group;
}
