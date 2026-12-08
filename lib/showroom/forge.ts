import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { barPitch, fieldSteps, leafWidths, type Finish, type GateBuild, type Section } from "../catalog";

const recipes: Record<Finish, [string, number, number]> = {
  black: ["#41433e", 0.82, 0.38],
  anthracite: ["#58616a", 0.68, 0.46],
  bronze: ["#98724c", 0.91, 0.32],
  ivory: ["#dfd5bd", 0.24, 0.35],
};

function grain() {
  const size = 128,
    bytes = new Uint8Array(size * size * 4);
  let seed = 127;
  for (let i = 0; i < bytes.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    bytes[i] = bytes[i + 1] = bytes[i + 2] = 72 + (seed >>> 24) * 0.45;
    bytes[i + 3] = 255;
  }
  const map = new T.DataTexture(bytes, size, size);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.repeat.set(3, 3);
  map.needsUpdate = true;
  return map;
}

/**
 * Materials are made once and shared by every model built with the same forge.
 * Making them anew for each change would send the shaders back to be compiled,
 * which is felt as a stutter on every click.
 */
export function createForge(stoneMap?: T.Texture) {
  const texture = grain();
  // The relief matches the studio floor, so walls and floor use one shader.
  const textured = stoneMap ? { map: stoneMap, bumpMap: stoneMap, bumpScale: 0.002 } : {};
  const shared = {
    bronze: new T.MeshStandardMaterial({
      color: "#a78051",
      metalness: 0.93,
      roughness: 0.29,
      bumpMap: texture,
      bumpScale: 0.00035,
    }),
    inset: new T.MeshStandardMaterial({ color: "#282922", metalness: 0.65, roughness: 0.48 }),
    highlight: new T.MeshStandardMaterial({
      color: "#ffb45e",
      emissive: "#e0650f",
      emissiveIntensity: 0.85,
      metalness: 0.3,
      roughness: 0.45,
    }),
    stone: new T.MeshStandardMaterial({ ...textured, color: "#8b8576", roughness: 0.93 }),
    coping: new T.MeshStandardMaterial({ ...textured, color: "#cfc8b8", roughness: 0.85 }),
  };
  const irons = new Map<Finish, T.MeshStandardMaterial>();
  return {
    metals(finish: Finish) {
      let iron = irons.get(finish);
      if (!iron) {
        const [color, metalness, roughness] = recipes[finish];
        iron = new T.MeshStandardMaterial({ color, metalness, roughness, bumpMap: texture, bumpScale: 0.00065 });
        irons.set(finish, iron);
      }
      return { ...shared, iron };
    },
    dispose() {
      for (const item of [...irons.values(), ...Object.values(shared), texture]) item.dispose();
    },
  };
}
export type Forge = ReturnType<typeof createForge>;
type Metals = ReturnType<Forge["metals"]>;

// Every distinct part is modelled once and then repeated as instances, so a
// change in the Studio only has to work out where things go.
const shapes = new Map<string, T.BufferGeometry>();
function shape(key: string, make: () => T.BufferGeometry) {
  let geometry = shapes.get(key);
  if (!geometry) shapes.set(key, (geometry = make()));
  return geometry;
}

const axis = new T.Vector3(0, 0, 1);
const turn = new T.Quaternion();
const mm = (value: number) => Math.round(value * 10000) / 10000;

class Fabrication {
  private batches = new Map<string, { geometry: T.BufferGeometry; material: T.Material; matrices: T.Matrix4[] }>();
  readonly origin = new T.Vector3();
  constructor(readonly metals: Metals) {}

  place(
    key: string,
    make: () => T.BufferGeometry,
    material: T.Material,
    x: number,
    y: number,
    z: number,
    rotation = 0,
    stretch = 1,
  ) {
    const id = `${key}|${material.uuid}`;
    let batch = this.batches.get(id);
    if (!batch) this.batches.set(id, (batch = { geometry: shape(key, make), material, matrices: [] }));
    batch.matrices.push(
      new T.Matrix4().compose(
        new T.Vector3(x, y, z).add(this.origin),
        turn.setFromAxisAngle(axis, rotation),
        new T.Vector3(1, stretch, 1),
      ),
    );
  }

  /** A bevelled flat bar. Its longer side runs along the bar. */
  bar(x: number, y: number, z: number, w: number, h: number, d: number, material = this.metals.iron, angle = 0) {
    const level = w > h;
    const length = level ? w : h,
      thick = mm(level ? h : w),
      deep = mm(d);
    // Lengths are grouped to the nearest quarter metre so end bevels hardly stretch.
    const base = Math.max(0.05, Math.round(length * 4) / 4);
    this.place(
      `box|${thick}|${deep}|${base}`,
      () => new RoundedBoxGeometry(thick, base, deep, 1, Math.min(0.0027, thick * 0.16, deep * 0.16)),
      material,
      x,
      y,
      z,
      level ? angle - Math.PI / 2 : angle,
      length / base,
    );
  }

  /** A round or six-sided rod. */
  rod(x: number, y: number, radius: number, length: number, sides: number, material: T.Material) {
    const r = mm(radius);
    this.place(
      `rod|${r}|${sides}`,
      () => {
        const geometry = new T.CylinderGeometry(r, r, 1, sides).rotateY(Math.PI / 2);
        if (sides > 8) return geometry;
        const facets = geometry.toNonIndexed();
        facets.computeVertexNormals();
        geometry.dispose();
        return facets;
      },
      material,
      x,
      y,
      0,
      0,
      length,
    );
  }

  turned(x: number, y: number, z: number, profile: number[][], material = this.metals.iron, segments = 22) {
    this.place(
      `turn|${segments}|${profile.join()}`,
      () => new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), segments),
      material,
      x,
      y,
      z,
    );
  }

  bolt(x: number, y: number, z: number, r = 0.009) {
    this.place(
      `washer|${r}`,
      () => new T.CylinderGeometry(r * 1.35, r * 1.35, 0.003, 16).rotateX(Math.PI / 2),
      this.metals.inset,
      x,
      y,
      z,
    );
    this.place(
      `nut|${r}`,
      () => new T.CylinderGeometry(r, r, 0.009, 6).rotateX(Math.PI / 2),
      this.metals.bronze,
      x,
      y,
      z + 0.004,
    );
  }

  finish(group = new T.Group()) {
    for (const { geometry, material, matrices } of this.batches.values()) {
      const mesh = new T.InstancedMesh(geometry, material, matrices.length);
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

function postCap(f: Fabrication, x: number, h: number, kind: GateBuild["cap"]) {
  const brass = f.metals.bronze;
  f.bar(x, h, 0, 0.112, 0.015, 0.112);
  f.bar(x, h + 0.011, 0, 0.105, 0.007, 0.105, brass);
  if (kind === "sphere") {
    f.turned(
      x,
      h + 0.014,
      0,
      [
        [0.048, 0],
        [0.048, 0.008],
        [0.033, 0.013],
        [0.025, 0.022],
        [0.027, 0.029],
        [0.031, 0.033],
      ],
      brass,
    );
    f.place("cap-ball", () => new T.SphereGeometry(0.044, 24, 16), brass, x, h + 0.079, 0);
  } else if (kind === "pyramid") {
    f.place("cap-point", () => new T.ConeGeometry(0.074, 0.057, 4).rotateY(Math.PI / 4), brass, x, h + 0.043, 0);
  } else f.bar(x, h + 0.023, 0, 0.112, 0.019, 0.112);
}

/** A tapered rectangular strap follows a spiral, flaring into the forged end. */
function scrollShape(s: number, mirror: number) {
  const a: T.Vector2[] = [],
    b: T.Vector2[] = [];
  const point = (t: number) => {
    const angle = t * Math.PI * 2.35,
      radius = s * (1 - 0.89 * t);
    return new T.Vector2(mirror * (s - radius * Math.cos(angle)), radius * Math.sin(angle));
  };
  for (let i = 0; i <= 44; i++) {
    const t = i / 44,
      p = point(t),
      tangent = point(t + 0.0001)
        .sub(p)
        .normalize();
    const half = 0.007 * (1 - 0.36 * t) + 0.002 * Math.pow(t, 6);
    const normal = new T.Vector2(-tangent.y, tangent.x).multiplyScalar(half);
    a.push(p.clone().add(normal));
    b.push(p.clone().sub(normal));
  }
  return new T.ExtrudeGeometry(new T.Shape([...a, ...b.reverse()]), {
    depth: 0.014,
    bevelEnabled: true,
    bevelSize: 0.0014,
    bevelThickness: 0.0014,
    bevelSegments: 2,
    steps: 1,
  });
}

function scroll(f: Fabrication, x: number, y: number, z: number, size: number, mirror: number) {
  const s = Math.round(size * 500) / 500;
  f.place(`scroll|${s}|${mirror}`, () => scrollShape(s, mirror), f.metals.iron, x, y, z);
}

function ornament(f: Fabrication, kind: GateBuild["ornament"], x: number, y: number, r: number) {
  if (kind === "scroll") {
    scroll(f, x, y, 0.018, r, 1);
    scroll(f, x, y, 0.018, r, -1);
    f.bar(x, y, 0.026, 0.025, 0.039, 0.025, f.metals.bronze);
  } else if (kind === "ring") {
    const outer = Math.round(r * 500) / 500;
    f.place(`ring|${outer}`, () => new T.TorusGeometry(outer, 0.008, 8, 40), f.metals.iron, x, y, 0.025);
    f.place(`ring|${mm(outer * 0.46)}`, () => new T.TorusGeometry(outer * 0.46, 0.006, 8, 28), f.metals.iron, x, y, 0.025);
    for (const side of [-1, 1]) f.bolt(x, y + side * outer, 0.036, 0.008);
  } else if (kind === "diamond") {
    const path = [
      [0, r * 1.28],
      [r, 0],
      [0, -r * 1.28],
      [-r, 0],
      [0, r * 1.28],
    ];
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        [c, d] = path[i];
      f.bar(
        x + (a + c) / 2,
        y + (b + d) / 2,
        0.027,
        0.014,
        Math.hypot(c - a, d - b),
        0.018,
        f.metals.iron,
        -Math.atan2(c - a, d - b),
      );
    }
    f.bolt(x, y + r * 1.28, 0.04, 0.008);
  }
}

const spear = [
  [0.013, 0],
  [0.017, 0.006],
  [0.011, 0.012],
  [0.009, 0.023],
  [0.022, 0.044],
  [0.016, 0.055],
  [0.001, 0.107],
];
const neck = [
  [0.013, 0],
  [0.017, 0.006],
  [0.009, 0.012],
  [0.009, 0.026],
];
const collar = [
  [0.014, 0],
  [0.019, 0.005],
  [0.016, 0.01],
  [0.016, 0.027],
  [0.019, 0.032],
  [0.013, 0.036],
];

const weight = { slim: 0.7, medium: 1, heavy: 1.45 };
const slatGap = { none: 0.002, small: 0.012, wide: 0.034 };
const bottom = 0.055;

export type Bar = { id: string; x: number; bottom: number; top: number };

type Leaf = {
  width: number;
  height: number;
  /** Height of the top rail across the leaf, u 0 → 1. */
  edge: (u: number) => number;
  /** The part of its section this leaf covers, 0 → 1, for placing ornaments. */
  span: [number, number];
  section: number;
  /** Bars already numbered in this section. */
  from: number;
  handle?: "left" | "right";
  crest?: "left" | "right" | "center";
};

/** One framed field of ironwork, built around x = 0. Returns its upright bars. */
function leaf(f: Fabrication, build: GateBuild, spec: Leaf, selected?: string) {
  const { width: w, height: h, edge } = spec,
    m = f.metals;
  const classic = build.style === "classic";
  const x0 = -w / 2,
    x1 = w / 2;
  const bars: Bar[] = [];
  for (const x of [x0 + 0.018, x1 - 0.018]) {
    const top = edge(x < 0 ? 0 : 1);
    f.bar(x, (bottom + top) / 2, 0, 0.036, top - bottom, 0.051);
  }
  f.bar(0, bottom + 0.025, 0, w, 0.05, 0.052);
  const segments = build.top === "flat" ? 1 : 24;
  for (let i = 0; i < segments; i++) {
    const l = i / segments,
      r = (i + 1) / segments,
      dy = edge(r) - edge(l),
      dx = (r - l) * w;
    f.bar(
      x0 + ((l + r) * w) / 2,
      (edge(l) + edge(r)) / 2,
      0,
      Math.hypot(dx, dy) + 0.002,
      0.036,
      0.052,
      m.iron,
      Math.atan2(dy, dx),
    );
  }

  const thick = Math.round((classic ? 17 : 26) * weight[build.weight]) / 1000;
  if (build.style === "privacy") {
    const rows = Math.max(5, Math.round(h / 0.102)),
      step = (edge(0) - bottom - 0.075) / rows;
    for (let i = 0; i < rows; i++)
      f.bar(0, bottom + 0.05 + step * (i + 0.5), -0.002, w - 0.058, step - slatGap[build.gap], 0.028);
  } else if (build.horizontal) {
    const room = edge(0) - bottom - 0.068,
      rows = Math.max(3, Math.round(room / (barPitch(build) * 1.2)));
    for (let i = 1; i < rows; i++) f.bar(0, bottom + 0.05 + (room * i) / rows, 0, w - 0.05, thick * 1.3, 0.03);
  } else {
    const count = fieldSteps(w, build);
    for (let i = 1; i < count; i++) {
      const u = i / count,
        x = x0 + w * u,
        top = edge(u);
      const id = `${spec.section}:${spec.from + i}`;
      const member = build.members[id];
      const metal = id === selected ? m.highlight : m.iron;
      const size = member?.thickness ? member.thickness / 1000 : thick;
      const profile = member?.profile ?? build.profile;
      const length = top - bottom,
        middle = (top + bottom) / 2;
      if (profile === "round" || profile === "hex")
        f.rod(x, middle, size / 2, length, profile === "round" ? 24 : 6, metal);
      else {
        const depth =
          profile === "square" ? size : profile === "flat" ? size / 4 : classic ? 0.024 : 0.048;
        f.bar(x, middle, 0, size, length, depth, metal);
      }
      const tipped = member?.tip ?? build.tip !== "none";
      if (tipped && build.tip === "ball") {
        f.turned(x, top + 0.018, 0, neck, metal, 12);
        f.place("tip-ball", () => new T.SphereGeometry(0.022, 16, 12), metal, x, top + 0.062, 0);
      } else if (tipped) f.turned(x, top + 0.018, 0, spear, metal, 6);
      if (member?.collar ?? build.rings)
        for (const y of [h * 0.22, h * 0.69])
          f.turned(x, y, 0, collar, id === selected ? m.highlight : m.bronze, 12);
      bars.push({ id, x, bottom, top });
    }
    f.bar(0, h * 0.205, 0.009, w - 0.035, 0.022, 0.035);
  }

  if (build.base) {
    const upper = h * 0.36;
    f.bar(0, (bottom + 0.05 + upper) / 2, -0.016, w - 0.05, upper - bottom - 0.05, 0.007);
    f.bar(0, upper, 0.006, w - 0.035, 0.026, 0.04);
  }

  if (build.ornament !== "none") {
    const count = Math.max(1, Math.round(w / 0.46)),
      r = Math.min((w / count) * 0.22, h * 0.091);
    const [from, to] = spec.span,
      share = to - from;
    const medallion = build.layout === "middle" && share === 1;
    if (medallion) ornament(f, build.ornament, 0, h * 0.51, Math.min(w * 0.19, h * 0.13));
    for (let i = 0; !medallion && i < count; i++) {
      const u = from + (share * (i + 0.5)) / count;
      if (build.layout === "middle" && Math.abs(u - 0.5) > (share * 0.5) / count + 1e-6) continue;
      if (build.layout === "alternate" && Math.round(u * (count / share) - 0.5) % 2) continue;
      ornament(f, build.ornament, x0 + ((i + 0.5) * w) / count, h * 0.51, r);
    }
  }

  if (build.crest && spec.crest) {
    const r = Math.min(0.13, h * 0.075);
    const at = spec.crest === "left" ? x0 + 0.02 : spec.crest === "right" ? x1 - 0.02 : 0;
    const u = (at - x0) / w;
    const y = edge(u) + r * 0.92;
    if (spec.crest !== "right") scroll(f, at, y, -0.007, r, 1);
    if (spec.crest !== "left") scroll(f, at, y, -0.007, r, -1);
    f.bar(at, edge(u) + r * 0.7, 0, 0.022, r * 1.5, 0.022, m.bronze);
    f.turned(at, edge(u) + r * 1.4, 0, spear, m.bronze, 6);
  }

  if (spec.handle) {
    const inward = spec.handle === "left" ? 1 : -1;
    const x = (spec.handle === "left" ? x0 : x1) + inward * 0.072,
      y = Math.min(h * 0.51, 1.05);
    f.bar(x, y, 0.035, 0.092, 0.225, 0.023);
    for (const dy of [-0.086, 0.086]) f.bolt(x, y + dy, 0.051, 0.007);
    f.turned(
      x,
      y + 0.008,
      0.079,
      [
        [0.014, -0.025],
        [0.019, -0.021],
        [0.019, 0.016],
        [0.012, 0.025],
      ],
      m.bronze,
    );
    f.bar(x + inward * 0.06, y + 0.029, 0.083, 0.15, 0.024, 0.026, m.bronze);
    f.bar(x, y - 0.05, 0.05, 0.012, 0.026, 0.008, m.inset);
  }
  return bars;
}

/** Barrel hinges at a leaf's pivot; the strap points into the leaf. */
function hinges(f: Fabrication, h: number, inward: number) {
  for (const level of [0.18, 0.67]) {
    f.turned(
      0,
      h * level,
      0,
      [
        [0.016, 0],
        [0.022, 0.007],
        [0.022, 0.044],
        [0.019, 0.047],
        [0.022, 0.052],
        [0.022, 0.092],
        [0.015, 0.1],
      ],
      f.metals.bronze,
    );
    f.bar(inward * 0.04, h * level + 0.05, 0.012, 0.085, 0.023, 0.02);
    f.bolt(inward * 0.067, h * level + 0.05, 0.027, 0.006);
  }
}

/** A box whose stone texture keeps its size however long the wall is. */
function masonry(w: number, h: number, d: number, x: number, y: number, material: T.Material) {
  const geometry = new T.BoxGeometry(w, h, d);
  const position = geometry.attributes.position,
    normal = geometry.attributes.normal,
    uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i++) {
    const side = Math.abs(normal.getX(i)) > 0.5,
      cap = Math.abs(normal.getY(i)) > 0.5;
    uv.setXY(
      i,
      ((side ? position.getZ(i) : position.getX(i)) + x) / 0.9,
      (cap ? position.getZ(i) : position.getY(i) + y) / 0.9,
    );
  }
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, 0);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

function profileOf(top: GateBuild["top"], h: number) {
  return (u: number) => {
    const swell = (1 - Math.cos(2 * Math.PI * u)) / 2;
    if (top === "arch") return h * (0.735 + 0.23 * swell);
    if (top === "dip") return h * (0.965 - 0.2 * swell);
    return h - 0.085;
  };
}

export function buildIron(build: GateBuild, options: { stone?: T.Texture; forge?: Forge; selected?: string } = {}) {
  // Without a shared forge the model keeps its own materials and frees them with itself.
  const own = options.forge ? undefined : createForge(options.stone);
  const m = (options.forge ?? own!).metals(build.finish),
    root = new T.Group();
  const walls: T.Mesh[] = [];
  const movers: ((value: number) => void)[] = [];
  const slides: { from: number; to: number; travel: number }[] = [];
  const bars: Bar[] = [];
  const focus = new T.Vector3();
  let focused = false;
  const width = build.sections.reduce((sum, item) => sum + item.width, 0) / 100;
  const behind = build.sections.some((item) => item.lift) ? -0.15 : -0.075;
  const starts: number[] = [];
  build.sections.reduce((x, item) => {
    starts.push(x);
    return x + item.width / 100;
  }, -width / 2);

  const fixed = new Fabrication(m);
  const tall = (item?: Section) => (item ? (item.height + item.lift) / 100 : 0);
  let height = 0;
  for (let i = 0; i <= build.sections.length; i++) {
    const x = i < build.sections.length ? starts[i] : width / 2;
    const h = Math.max(tall(build.sections[i - 1]), tall(build.sections[i]));
    height = Math.max(height, h);
    fixed.bar(x, h / 2, 0, 0.087, h, 0.087);
    fixed.bar(x, 0.014, 0, 0.138, 0.028, 0.138);
    postCap(fixed, x, h, build.cap);
    for (const dx of [-0.052, 0.052]) fixed.bolt(x + dx, 0.023, 0.052, 0.006);
  }

  build.sections.forEach((section, index) => {
    const span = section.width / 100,
      h = section.height / 100,
      lift = section.lift / 100;
    const left = starts[index] + 0.065,
      right = starts[index] + span - 0.065,
      middle = (left + right) / 2,
      w = right - left;
    const edge = profileOf(build.top, h);
    const [first] = leafWidths(section);
    const record = (found: Bar[], x: number, y = 0) =>
      bars.push(...found.map((bar) => ({ ...bar, x: bar.x + x, bottom: bar.bottom + y, top: bar.top + y })));

    if (section.kind === "fence") {
      fixed.origin.set(middle, lift, 0);
      const found = leaf(
        fixed,
        build,
        { width: first, height: h, edge, span: [0, 1], section: index, from: 0 },
        options.selected,
      );
      fixed.origin.set(0, 0, 0);
      record(found, middle, lift);
      if (lift) {
        const centre = starts[index] + span / 2;
        walls.push(
          masonry(span, lift - 0.035, 0.2, centre, (lift - 0.035) / 2, m.stone),
          masonry(span, 0.04, 0.25, centre, lift - 0.015, m.coping),
        );
      }
      if (!focused) focus.set(starts[index], height, 0.035);
      return;
    }

    if (!focused) {
      focused = true;
      const nudge = section.kind === "swing" ? 0.1 : section.side === "left" ? -w / 2 + 0.1 : w / 2 - 0.1;
      const handleSide = section.kind === "slide" ? -nudge : nudge;
      focus.set(middle + handleSide, Math.min(h * 0.51, 1.05), 0.035);
    }

    if (section.kind === "slide") {
      const direction = section.side === "left" ? -1 : 1;
      const group = new T.Group();
      const f = new Fabrication(m);
      const found = leaf(
        f,
        build,
        {
          width: first,
          height: h,
          edge,
          span: [0, 1],
          section: index,
          from: 0,
          handle: direction > 0 ? "left" : "right",
          crest: "center",
        },
        options.selected,
      );
      // Wheels under the leaf, running on the ground track.
      for (const x of [-w * 0.36, w * 0.36])
        f.place("wheel", () => new T.CylinderGeometry(0.036, 0.036, 0.03, 20).rotateX(Math.PI / 2), m.inset, x, 0.046, 0);
      group.add(f.finish());
      group.position.set(middle, 0, behind);
      root.add(group);
      record(found, middle);
      const travel = direction * w * 0.98;
      movers.push((value) => (group.position.x = middle + travel * value));
      slides.push({ from: left, to: right, travel });
      const track = w * 2;
      fixed.bar(middle + (direction * w) / 2, 0.008, behind, track, 0.016, 0.035, m.inset);
      const post = direction > 0 ? starts[index] + span : starts[index];
      fixed.bar(post, h * 0.9, behind / 2, 0.05, 0.04, Math.abs(behind), m.inset);
      fixed.place("guide", () => new T.CylinderGeometry(0.028, 0.028, 0.07, 18), m.bronze, post, h * 0.9, behind - 0.045);
      return;
    }

    const single = section.kind === "walk";
    const sides = single ? [section.side === "right" ? 1 : -1] : [-1, 1];
    let numbered = 0;
    for (const side of sides) {
      const pivot = new T.Group();
      pivot.position.x = side < 0 ? left : right;
      const f = new Fabrication(m);
      const second = !single && side > 0;
      const found = leaf(
        f,
        build,
        {
          width: first,
          height: h,
          edge: single ? edge : (u) => edge((u + (second ? 1 : 0)) / 2),
          span: single ? [0, 1] : second ? [0.5, 1] : [0, 0.5],
          section: index,
          from: numbered,
          handle: single ? (side < 0 ? "right" : "left") : second ? "left" : undefined,
          crest: single ? "center" : second ? "left" : "right",
        },
        options.selected,
      );
      numbered += found.length;
      const offset = (-side * first) / 2;
      const mesh = f.finish();
      mesh.position.x = offset;
      pivot.add(mesh);
      const joint = new Fabrication(m);
      hinges(joint, h, -side);
      pivot.add(joint.finish());
      root.add(pivot);
      record(found, pivot.position.x + offset);
      movers.push((value) => (pivot.rotation.y = -side * value * Math.PI * 0.49));
    }
  });

  fixed.finish(root);
  if (walls.length) root.add(...walls);

  return {
    root,
    width,
    height,
    /** Upright bars in their closed position, for picking one on the model. */
    bars,
    /** The handle of the first gate, or the top of the first post: the close-up view. */
    focus,
    /** Horizontal extent at a given opening, so a sliding leaf stays in frame. */
    bounds(value: number): [number, number] {
      return slides.reduce<[number, number]>(
        ([min, max], slide) => [
          Math.min(min, slide.from + slide.travel * value),
          Math.max(max, slide.to + slide.travel * value),
        ],
        [-width / 2, width / 2],
      );
    },
    open(value: number) {
      movers.forEach((move) => move(value));
    },
    dispose() {
      root.traverse((item) => {
        if (item instanceof T.InstancedMesh) item.dispose();
      });
      walls.forEach((wall) => wall.geometry.dispose());
      own?.dispose();
    },
  };
}
