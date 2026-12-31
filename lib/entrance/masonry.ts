import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const noise = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

/** Hand-laid limestone: every block gets its own tone, texture offset and rough face. */
class Masonry {
  private parts: T.BufferGeometry[] = [];
  private seed = 1;

  random() {
    return noise(this.seed++);
  }

  block(w: number, h: number, d: number, x: number, y: number, z: number, tone = 1) {
    const geometry = new RoundedBoxGeometry(w, h, d, 3, Math.min(0.016, h * 0.18));
    const position = geometry.attributes.position,
      normal = geometry.attributes.normal,
      uv = geometry.attributes.uv,
      color = new Float32Array(position.count * 3);
    const shift = [this.random() * 3, this.random() * 3],
      shade = tone * (0.66 + this.random() * 0.46),
      warmth = this.random() * 0.09,
      seed = this.seed;
    for (let i = 0; i < position.count; i++) {
      let px = position.getX(i),
        py = position.getY(i),
        pz = position.getZ(i);
      // Hash the position itself so duplicated seam vertices move together.
      const key = seed + px * 91.7 + py * 53.3 + pz * 37.9;
      px += (noise(key) - 0.5) * 0.007;
      py += (noise(key + 3.1) - 0.5) * 0.005;
      pz += (noise(key + 7.7) - 0.5) * 0.007;
      position.setXYZ(i, px, py, pz);
      const nx = Math.abs(normal.getX(i)),
        ny = Math.abs(normal.getY(i));
      const u = nx > 0.7 ? pz : px,
        v = ny > 0.7 ? pz : py;
      uv.setXY(i, u / 0.9 + shift[0], v / 0.9 + shift[1]);
      color.set([shade, shade * (0.985 - warmth * 0.5), shade * (0.955 - warmth)], i * 3);
    }
    geometry.setAttribute("color", new T.BufferAttribute(color, 3));
    geometry.translate(x, y, z);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    this.parts.push(flat);
  }

  build(material: T.Material) {
    const merged = mergeGeometries(this.parts)!;
    this.parts.forEach((part) => part.dispose());
    this.parts = [];
    const mesh = new T.Mesh(merged, material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

function lantern(iron: T.Material, glass: T.Material) {
  const group = new T.Group();
  const add = (geometry: T.BufferGeometry, x: number, y: number, z: number, material = iron) => {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = material === iron;
    group.add(mesh);
  };
  add(new T.BoxGeometry(0.19, 0.025, 0.19), 0, 0.012, 0);
  add(new T.BoxGeometry(0.09, 0.05, 0.09), 0, 0.048, 0);
  add(new T.BoxGeometry(0.118, 0.17, 0.118), 0, 0.17, 0, glass);
  for (const x of [-0.066, 0.066])
    for (const z of [-0.066, 0.066]) add(new T.BoxGeometry(0.012, 0.19, 0.012), x, 0.17, z);
  add(new T.BoxGeometry(0.17, 0.018, 0.17), 0, 0.268, 0);
  add(new T.ConeGeometry(0.125, 0.085, 4).rotateY(Math.PI / 4), 0, 0.319, 0);
  add(new T.SphereGeometry(0.019, 12, 8), 0, 0.375, 0);
  return group;
}

/** Two bonded pillars with lanterns and garden walls, sized to the gate. */
export function entranceMasonry(width: number, height: number, stone: T.Texture) {
  const root = new T.Group();
  const material = new T.MeshStandardMaterial({
    map: stone,
    bumpMap: stone,
    bumpScale: 3,
    color: "#a9a292",
    roughness: 0.92,
    vertexColors: true,
  });
  const iron = new T.MeshStandardMaterial({ color: "#2a2b26", metalness: 0.85, roughness: 0.4 });
  const glass = new T.MeshStandardMaterial({
    color: "#ffd9a0",
    emissive: "#ffac4d",
    emissiveIntensity: 1.9,
    roughness: 0.35,
  });
  const masonry = new Masonry();
  const pillar = height + 0.1,
    rows = Math.round(pillar / 0.24),
    rise = pillar / rows;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 + 0.3);
    for (let row = 0; row < rows; row++) {
      const y = row * rise + rise / 2;
      if (row % 2) {
        const split = 0.17 + masonry.random() * 0.12;
        masonry.block(split - 0.008, rise - 0.01, 0.46, x - 0.23 + split / 2, y, -0.08);
        masonry.block(0.452 - split, rise - 0.01, 0.46, x + 0.23 - (0.46 - split) / 2, y, -0.08);
      } else masonry.block(0.46, rise - 0.01, 0.46, x, y, -0.08);
    }
    masonry.block(0.57, 0.075, 0.57, x, pillar + 0.037, -0.08, 1.08);
    masonry.block(0.45, 0.05, 0.45, x, pillar + 0.1, -0.08, 1.04);

    const start = width / 2 + 0.54,
      end = start + 5.5;
    for (let row = 0; row < 4; row++) {
      let at = start;
      while (at < end) {
        const size = 0.2 + masonry.random() * 0.34;
        masonry.block(size - 0.012, 0.188, 0.26 + masonry.random() * 0.04, side * (at + size / 2), row * 0.2 + 0.1, -0.1, 0.92);
        at += size;
      }
    }
    for (let at = start; at < end; at += 0.62)
      masonry.block(0.608, 0.07, 0.38, side * (at + 0.31), 0.837, -0.1, 1.08);

    const lamp = lantern(iron, glass);
    lamp.position.set(x, pillar + 0.125, -0.08);
    root.add(lamp);
    const light = new T.PointLight("#ffb56b", 0.42, 2.2, 2);
    light.position.set(x, pillar + 0.3, 0.12);
    root.add(light);
  }
  root.add(masonry.build(material));
  return root;
}
