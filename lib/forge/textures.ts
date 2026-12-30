// Surfaces drawn in code, so the scenes need no downloaded textures: hammered
// iron, coursed stone, paving, plaster, roof tiles and grass.
import * as T from "three";

export type Surface = { map?: T.Texture; normalMap: T.Texture; roughnessMap?: T.Texture };

/** Repeatable random numbers, so every visit builds the same stones. */
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise that tiles: `cells` lattice points across the square. */
function lattice(size: number, cells: number, seed: number) {
  const next = random(seed);
  const grid = Float32Array.from({ length: cells * cells }, next);
  const out = new Float32Array(size * size);
  const step = cells / size;
  for (let y = 0; y < size; y++) {
    const fy = y * step,
      y0 = fy | 0,
      y1 = (y0 + 1) % cells;
    let ty = fy - y0;
    ty = ty * ty * (3 - 2 * ty);
    for (let x = 0; x < size; x++) {
      const fx = x * step,
        x0 = fx | 0,
        x1 = (x0 + 1) % cells;
      let tx = fx - x0;
      tx = tx * tx * (3 - 2 * tx);
      const a = grid[y0 * cells + x0],
        b = grid[y0 * cells + x1],
        c = grid[y1 * cells + x0],
        d = grid[y1 * cells + x1];
      out[y * size + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
  }
  return out;
}

/** Several sizes of noise on top of each other, 0 → 1. */
function grain(size: number, cells: number, octaves: number, seed: number) {
  const out = new Float32Array(size * size);
  let weight = 0.5;
  for (let o = 0; o < octaves; o++, weight /= 2) {
    const layer = lattice(size, cells << o, seed + o * 17);
    for (let i = 0; i < out.length; i++) out[i] += layer[i] * weight;
  }
  return out;
}

function texture(size: number, paint: (i: number) => [number, number, number], color: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  const image = context.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const [r, g, b] = paint(i);
    image.data.set([r, g, b, 255], i * 4);
  }
  context.putImageData(image, 0, 0);
  const out = new T.CanvasTexture(canvas);
  out.wrapS = out.wrapT = T.RepeatWrapping;
  out.anisotropy = 8;
  if (color) out.colorSpace = T.SRGBColorSpace;
  return out;
}

/** The slope of a height field, as a tangent-space normal map. */
function normals(size: number, height: Float32Array, depth: number) {
  return texture(
    size,
    (i) => {
      const x = i % size,
        y = (i / size) | 0;
      const at = (u: number, v: number) => height[((v + size) % size) * size + ((u + size) % size)];
      const dx = (at(x + 1, y) - at(x - 1, y)) * depth,
        // Canvas rows run down, texture v runs up.
        dy = (at(x, y - 1) - at(x, y + 1)) * depth;
      const length = Math.hypot(dx, dy, 1);
      return [128 - (dx / length) * 127, 128 - (dy / length) * 127, 128 + (1 / length) * 127];
    },
    false,
  );
}

const grey = (value: number): [number, number, number] => [value, value, value];
const mix = (a: number[], b: number[], t: number): [number, number, number] => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** Bar stock under the hammer: shallow overlapping dents and mill scale. */
export function hammered(): Surface {
  const size = 256,
    next = random(7),
    height = grain(size, 16, 3, 3);
  for (let n = 0; n < 420; n++) {
    const cx = next() * size,
      cy = next() * size,
      r = 6 + next() * 13,
      deep = 0.16 + next() * 0.2;
    for (let y = -r | 0; y <= r; y++)
      for (let x = -r | 0; x <= r; x++) {
        const d = (x * x + y * y) / (r * r);
        if (d >= 1) continue;
        height[((((cy + y) | 0) + size) % size) * size + ((((cx + x) | 0) + size) % size)] -= deep * (1 - d) * (1 - d);
      }
  }
  const scale = grain(size, 8, 4, 11);
  return {
    normalMap: normals(size, height, 2.4),
    roughnessMap: texture(size, (i) => grey(110 + scale[i] * 150), false),
  };
}

type Block = { tone: number; lift: number };

/** Coursed, rough-dressed limestone or, with flat joints, paving flags. */
function masonry(seed: number, rows: number, pale: number[], dark: number[], mortar: number[], depth: number): Surface {
  const size = 512,
    next = random(seed);
  const courses = Array.from({ length: rows }, () => {
    const cuts = [0];
    while (cuts[cuts.length - 1] < size) cuts.push(cuts[cuts.length - 1] + size * (0.16 + next() * 0.2));
    cuts[cuts.length - 1] = size;
    // A sliver at the end joins its neighbour.
    if (cuts.length > 2 && size - cuts[cuts.length - 2] < size * 0.1) cuts.splice(-2, 1);
    return {
      shift: next() * size,
      cuts,
      blocks: cuts.map((): Block => ({ tone: next(), lift: next() })),
    };
  });
  const rough = grain(size, 12, 5, seed + 1),
    fine = grain(size, 64, 3, seed + 2),
    height = new Float32Array(size * size),
    paint = new Float32Array(size * size),
    stone = new Float32Array(size * size);
  const course = size / rows;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      // Joints wander: hand-cut stone has no straight edges.
      const wob = (rough[i] - 0.5) * 22;
      const v = (((y + wob) % size) + size) % size;
      const row = courses[Math.min(rows - 1, (v / course) | 0)];
      const u = (((x + wob + row.shift) % size) + size) % size;
      let k = 0;
      while (row.cuts[k + 1] <= u) k++;
      const edge = Math.min(u - row.cuts[k], row.cuts[k + 1] - u, v % course, course - (v % course));
      const face = T.MathUtils.smoothstep(edge, 2, 14);
      stone[i] = edge > 3 ? 1 : 0;
      paint[i] = row.blocks[k].tone * 0.65 + rough[i] * 0.45 + (fine[i] - 0.5) * 0.5;
      height[i] = face * (0.55 + row.blocks[k].lift * 0.25 + rough[i] * 0.7) + fine[i] * 0.22;
    }
  return {
    map: texture(
      size,
      (i) => {
        const c = stone[i] ? mix(dark, pale, T.MathUtils.clamp(paint[i], 0, 1)) : mortar;
        const speck = (fine[i] - 0.5) * 34;
        return [c[0] + speck, c[1] + speck, c[2] + speck];
      },
      true,
    ),
    normalMap: normals(size, height, depth),
  };
}

export const stonework = () => masonry(21, 5, [196, 180, 154], [122, 108, 90], [96, 88, 76], 6);
export const paving = () => masonry(52, 4, [150, 142, 130], [88, 84, 78], [42, 40, 36], 4.5);

export function plaster(): Surface {
  const size = 256,
    rough = grain(size, 24, 4, 31),
    stain = grain(size, 4, 3, 33);
  return {
    map: texture(size, (i) => mix([214, 196, 168], [238, 226, 205], stain[i]), true),
    normalMap: normals(size, rough, 1.6),
  };
}

/** Half-round terracotta tiles in overlapping rows. */
export function tiles(): Surface {
  const size = 512,
    across = 10,
    down = 8,
    next = random(61),
    tone = Array.from({ length: across * down * 2 }, next),
    fine = grain(size, 48, 3, 63),
    height = new Float32Array(size * size),
    paint = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        row = ((y / size) * down) | 0,
        u = (x / size) * across + (row % 2) * 0.5,
        v = ((y / size) * down) % 1;
      const barrel = Math.sin((u % 1) * Math.PI);
      height[i] = barrel * 0.9 + v * 0.7 + fine[i] * 0.2;
      paint[i] = tone[(row * across + (u | 0)) % tone.length] * 0.7 + barrel * 0.3 - (v < 0.1 ? 0.5 : 0);
    }
  return {
    map: texture(size, (i) => mix([104, 46, 30], [196, 108, 66], T.MathUtils.clamp(paint[i] + fine[i] * 0.3 - 0.15, 0, 1)), true),
    normalMap: normals(size, height, 5),
  };
}

export function grass(): Surface {
  const size = 256,
    fine = grain(size, 64, 3, 71),
    patch = grain(size, 5, 4, 73);
  return {
    map: texture(size, (i) => mix([38, 52, 26], [96, 112, 56], T.MathUtils.clamp(patch[i] * 0.8 + fine[i] * 0.7 - 0.25, 0, 1)), true),
    normalMap: normals(size, fine, 3),
  };
}

/** The same drawing at another size, sharing the pixels. */
export function tiled(surface: Surface, x: number, y: number): Surface {
  const copy = (source?: T.Texture) => {
    if (!source) return undefined;
    const next = source.clone();
    next.repeat.set(x, y);
    next.needsUpdate = true;
    return next;
  };
  return {
    map: copy(surface.map),
    normalMap: copy(surface.normalMap)!,
    roughnessMap: copy(surface.roughnessMap),
  };
}

export function disposeSurface(surface: Surface) {
  surface.map?.dispose();
  surface.normalMap.dispose();
  surface.roughnessMap?.dispose();
}

const drawings = { hammered, stonework, paving, plaster, tiles, grass };
type Name = keyof typeof drawings;
const drawn = new Map<Name, Surface>();

/** All the surfaces, drawn once per visit, letting the page breathe between them. */
export async function surfaces() {
  for (const name of Object.keys(drawings) as Name[]) {
    if (drawn.has(name)) continue;
    await new Promise((resolve) => setTimeout(resolve));
    drawn.set(name, drawings[name]());
  }
  return Object.fromEntries(drawn) as Record<Name, Surface>;
}
