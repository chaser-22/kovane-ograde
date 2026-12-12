import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  barPitch,
  barPlaces,
  barWidth,
  crestSize,
  leafWidths,
  stileWidth,
  underCrest,
  type Finish,
  type GateBuild,
  type Section,
} from "../catalog";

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
  private batches = new Map<
    string,
    { geometry: T.BufferGeometry; material: T.Material; matrices: T.Matrix4[]; parts: string[] }
  >();
  private readonly pieces: T.Mesh[] = [];
  readonly origin = new T.Vector3();
  /** Names what is being made, so that the fit of the parts can be checked. */
  part = "frame";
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
    if (!batch) this.batches.set(id, (batch = { geometry: shape(key, make), material, matrices: [], parts: [] }));
    batch.parts.push(this.part);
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

  /** A bolt head on the face of the ironwork, whose washer is centred at depth z. */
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

  /** A bolt standing on a flat plate, whose top face is at y. */
  anchor(x: number, y: number, z: number) {
    this.place("anchor-washer", () => new T.CylinderGeometry(0.0095, 0.0095, 0.003, 16), this.metals.inset, x, y + 0.0015, z);
    this.place("anchor-nut", () => new T.CylinderGeometry(0.007, 0.007, 0.009, 6), this.metals.bronze, x, y + 0.0055, z);
  }

  /** A round pin pointing out of the face of the ironwork, from one depth to another. */
  pin(x: number, y: number, from: number, to: number, radius: number, material: T.Material) {
    const length = mm(to - from),
      r = mm(radius);
    this.place(
      `pin|${r}|${length}`,
      () => new T.CylinderGeometry(r, r, length, 18).rotateX(Math.PI / 2),
      material,
      x,
      y,
      (from + to) / 2,
    );
  }

  /** A part made to measure for this model alone, and thrown away with it. */
  fitted(geometry: T.BufferGeometry, material = this.metals.iron) {
    const mesh = new T.Mesh(geometry.translate(this.origin.x, this.origin.y, this.origin.z), material);
    mesh.name = this.part;
    mesh.userData.fitted = true;
    mesh.castShadow = mesh.receiveShadow = true;
    this.pieces.push(mesh);
  }

  finish(group = new T.Group()) {
    if (this.pieces.length) group.add(...this.pieces);
    for (const { geometry, material, matrices, parts } of this.batches.values()) {
      const mesh = new T.InstancedMesh(geometry, material, matrices.length);
      mesh.userData.parts = parts;
      matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

function postCap(f: Fabrication, x: number, h: number, kind: GateBuild["cap"]) {
  const brass = f.metals.bronze;
  f.part = "cap";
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

/** A point of the forged spiral, `t` running from 0 at its root to 1 in the curl. */
function curl(t: number, size: number) {
  const angle = t * Math.PI * 2.35,
    radius = size * (1 - 0.89 * t);
  return [size - radius * Math.cos(angle), radius * Math.sin(angle)] as const;
}
/** Half the width of the strap along the spiral. */
const strap = (t: number) => 0.007 * (1 - 0.36 * t) + 0.002 * Math.pow(t, 6);

/** A tapered rectangular strap follows a spiral, flaring into the forged end. */
function scrollShape(s: number, mirror: number, rise: number, weight: number) {
  const a: T.Vector2[] = [],
    b: T.Vector2[] = [];
  const point = (t: number) => {
    const [x, y] = curl(t, s);
    return new T.Vector2(mirror * x, rise * y);
  };
  for (let i = 0; i <= 44; i++) {
    const t = i / 44,
      p = point(t),
      tangent = point(t + 0.0001)
        .sub(p)
        .normalize();
    const normal = new T.Vector2(-tangent.y, tangent.x).multiplyScalar(strap(t) * weight);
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

/** Rounded to half a millimetre, so that equal parts are modelled once. */
const half = (value: number) => Math.round(value * 2000) / 2000;

/** A curl of the given size. A negative `rise` turns it downwards. */
function scroll(f: Fabrication, x: number, y: number, z: number, size: number, mirror: number, rise = 1, weight = 1) {
  const s = half(size),
    // Rounded towards zero, so a curl and its mirror image stay the same height.
    k = Math.trunc(rise * 50) / 50;
  f.place(`scroll|${s}|${mirror}|${k}|${weight}`, () => scrollShape(s, mirror, k, weight), f.metals.iron, x, y, z);
}

type OrnamentKind = Exclude<GateBuild["ornament"], "none">;
/** Air kept above and below an ornament, twice over. */
const pad = 0.012;
/** The ornament scrolls are forged from a heavier strap than the crest. */
const bold = 1.2;

/**
 * Dimensions of an ornament that stands on a bar and reaches `side` from the
 * middle of it, being no more than `tall` high on either side. `core` is half
 * the width of that bar.
 */
function measure(kind: OrnamentKind, side: number, tall: number, core: number) {
  if (kind === "scroll") {
    // Each curl starts on a side face of the bar; its outer edge ends at `side`.
    const root = core + 0.005,
      size = Math.max(0.024, (side - root - 0.0086) / 1.633);
    // A pair above and a mirrored pair below, where there is height for both:
    // each side then reads as one forged C, and the pairs touch at the middle.
    const both = Math.min(1.15, (tall - 0.0155) / (1.257 * size));
    if (both >= 0.7) {
      const lift = 0.438 * size * both + 0.0065;
      return { size, rise: both, root, lift, high: lift + 0.819 * size * both + 0.009 };
    }
    const rise = Math.min(1.35, (tall - 0.009) / (0.635 * size));
    return { size, rise, root, lift: 0, high: 0.635 * size * rise + 0.009 };
  }
  const size = side - (kind === "ring" ? 0.008 : 0.0086),
    rise = Math.min(kind === "ring" ? size : size * 1.28, tall - 0.009);
  return { size, rise, root: 0, lift: 0, high: rise + 0.009 };
}

/** One ornament in the plane of the bars, around the middle of its bar at (x, y). */
function ornament(
  f: Fabrication,
  kind: OrnamentKind,
  x: number,
  y: number,
  { size, rise, root, lift }: ReturnType<typeof measure>,
  deep: number,
) {
  if (kind === "scroll") {
    // A single pair climbs higher than it dips, so its root sits below the middle.
    const middle = lift ? y : y - 0.19 * size * rise;
    for (const way of [-1, 1]) {
      const at = x + way * root;
      if (!lift) scroll(f, at, middle, -0.007, size, way, rise, bold);
      else {
        for (const up of [1, -1]) scroll(f, at, y + up * lift, -0.007, size, way, up * rise, bold);
        // The stem that makes the upper and the lower curl one piece.
        f.bar(at, y, 0, 0.0168, 2 * lift, 0.0168);
      }
    }
    // A forged collar goes right around the bar and the scroll stems.
    const deepest = Math.max(deep, 0.0168) + 0.006;
    f.bar(x, middle, 0, 2 * (root + 0.0098), lift ? 0.044 : 0.032, deepest, f.metals.bronze);
    return;
  }
  if (kind === "ring") {
    const outer = [half(size), half(rise)],
      inner = [half(size * 0.46), half(rise * 0.46)];
    for (const [[rx, ry], tube, around] of [
      [outer, 0.008, 40],
      [inner, 0.006, 28],
    ] as const)
      f.place(
        `oval|${rx}|${ry}|${tube}`,
        () => new T.TorusGeometry(rx, tube, 8, around).scale(1, ry / rx, 1),
        f.metals.iron,
        x,
        y,
        0,
      );
    // Links hold the inner ring on both sides; above and below, the bar itself does.
    for (const way of [-1, 1])
      f.bar(x + (way * (outer[0] + inner[0])) / 2, y, 0, outer[0] - inner[0], 0.011, 0.01);
  } else {
    const path = [
      [0, rise],
      [size, 0],
      [0, -rise],
      [-size, 0],
      [0, rise],
    ];
    for (let i = 1; i < path.length; i++) {
      const [a, b] = path[i - 1],
        [c, d] = path[i];
      // A little over length, so the corners close.
      f.bar(
        x + (a + c) / 2,
        y + (b + d) / 2,
        0,
        0.014,
        Math.hypot(c - a, d - b) + 0.01,
        0.018,
        f.metals.iron,
        -Math.atan2(c - a, d - b),
      );
    }
  }
  // Riveted to its bar at the top and the bottom.
  for (const way of [-1, 1]) f.bolt(x, y + way * rise, deep / 2 + 0.0015, 0.008);
}

/**
 * Which bars carry an ornament, counted from the middle one: mirrored, evenly
 * apart, close to `wanted` bars from each other and none beyond `last`.
 */
function carriers(last: number, wanted: number, closest: number) {
  let best = [0],
    score = Infinity;
  for (let apart = closest; apart <= wanted + 2; apart++)
    // An even number of ornaments straddles the middle, which needs an even spacing.
    for (const first of apart % 2 ? [0] : [0, apart / 2]) {
      if (first > last) continue;
      const side: number[] = [];
      for (let n = first; n <= last; n += apart) side.push(n);
      const at = [...side.filter(Boolean).map((n) => -n).reverse(), ...side];
      // Neighbours would rather not share a bar, and one alone looks lost in a wide field.
      const value =
        Math.abs(apart - wanted) +
        0.7 * (last - side[side.length - 1]) +
        (apart === closest ? 1 : 0) +
        (at.length === 1 ? 1 : 0);
      if (value < score) [best, score] = [at, value];
    }
  return best;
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

const slatGap = { none: 0.002, small: 0.012, wide: 0.034 };
/** Underside of the bottom rail, and its top. */
const bottom = 0.055;
const sill = bottom + 0.05;
/** Half the height of the top rail. */
const rail = 0.018;
/** How far the lock and its lever reach in from the edge of a leaf. */
const lockReach = 0.175;

/** The heights shared by the parts of a gate or fence field that is `h` tall. */
function levels(build: GateBuild, h: number) {
  // The lowest the top rail comes anywhere across it.
  const lowest = build.top === "arch" ? h * 0.735 : build.top === "dip" ? h * 0.765 : h - 0.085;
  return {
    lowest,
    middle: h * 0.205,
    base: h * 0.36,
    /** Undersides of the two rows of rings: clear of the rails at any height. */
    collars: [Math.max(h * 0.22, h * 0.205 + 0.017), Math.min(h * 0.69, lowest - 0.066)],
    lock: Math.min(h * 0.51, 1.05),
  };
}

const depthOf = (profile: GateBuild["profile"], size: number, classic: boolean) =>
  profile === "flat" ? size / 4 : profile === "standard" ? (classic ? 0.024 : 0.048) : size;

export type Bar = { id: string; x: number; bottom: number; top: number; z: number };

type Leaf = {
  width: number;
  height: number;
  /** Height of the top rail across the leaf, u 0 → 1. */
  edge: (u: number) => number;
  /** Which leaf of its section this is, and how many there are. */
  place: number;
  leaves: number;
  section: number;
  /** Bars already numbered in this section. */
  from: number;
  /** There is a lock in this section: ornaments on every leaf of it keep clear. */
  locked?: boolean;
  handle?: "left" | "right";
  /** A sliding leaf has a flat pull, so that nothing catches as it passes a post. */
  pull?: boolean;
  crest?: "left" | "right" | "center";
};

/** A curved top rail in one piece, so that it flows without joints. */
function curvedRail(w: number, edge: (u: number) => number, slopeAt: (u: number) => number) {
  const upper: T.Vector2[] = [],
    lower: T.Vector2[] = [];
  for (let i = 0; i <= 64; i++) {
    const u = i / 64,
      point = new T.Vector2((u - 0.5) * w, edge(u)),
      out = new T.Vector2(-slopeAt(u), 1).setLength(rail);
    upper.push(point.clone().add(out));
    lower.push(point.sub(out));
  }
  return new T.ExtrudeGeometry(new T.Shape([...upper, ...lower.reverse()]), {
    depth: 0.049,
    bevelEnabled: true,
    bevelSize: 0.0015,
    bevelThickness: 0.0015,
    bevelOffset: -0.0015,
    bevelSegments: 1,
    steps: 1,
  }).translate(0, 0, -0.0245);
}

/** One framed field of ironwork, built around x = 0. Returns its upright bars. */
function leaf(f: Fabrication, build: GateBuild, spec: Leaf, selected?: string) {
  const { width: w, height: h, edge } = spec,
    m = f.metals;
  const classic = build.style === "classic";
  const x0 = -w / 2,
    x1 = w / 2;
  const level = levels(build, h);
  const bars: Bar[] = [];
  const slopeAt = (u: number) => (edge(Math.min(1, u + 0.002)) - edge(Math.max(0, u - 0.002))) / (0.004 * w);
  /** Half the width and the full depth of each upright bar, by where it stands. */
  const uprights: { x: number; core: number; deep: number }[] = [];
  f.part = "stile";
  for (const x of [x0 + stileWidth / 2, x1 - stileWidth / 2]) {
    const top = edge(x < 0 ? 0 : 1);
    f.bar(x, (bottom + top) / 2, 0, stileWidth, top - bottom, 0.051);
  }
  f.part = "sill";
  f.bar(0, bottom + 0.025, 0, w, 0.05, 0.052);
  f.part = "rail";
  if (build.top === "flat") f.bar(0, edge(0), 0, w, 2 * rail, 0.052);
  else f.fitted(curvedRail(w, edge, slopeAt));

  const thick = barWidth(build);
  // A rail that runs from stile to stile, welded just into each.
  const between = w - 2 * stileWidth + 0.006;
  let upper = level.base;
  if (build.style === "privacy") {
    // Equal gaps above, between and below the slats.
    const room = edge(0) - rail - sill,
      rows = Math.max(5, Math.round(h / 0.102)),
      gap = slatGap[build.gap],
      slat = (room - gap * (rows + 1)) / rows;
    f.part = "slat";
    for (let i = 0; i < rows; i++) f.bar(0, sill + gap + slat / 2 + i * (slat + gap), -0.002, w - 0.058, slat, 0.028);
  } else if (build.horizontal) {
    const room = edge(0) - rail - sill,
      rows = Math.max(3, Math.round(room / (barPitch(build) * 1.2))),
      size = thick * 1.3,
      gap = (room - (rows - 1) * size) / rows;
    const at = (i: number) => sill + gap * i + size * (i - 0.5);
    // A solid lower part ends exactly on one of the bars, which becomes its rail.
    let closing = 0;
    if (build.base) {
      closing = Math.min(rows - 1, Math.max(1, Math.round((level.base - sill) / (gap + size))));
      // Never on the level of the lock.
      while (spec.locked && closing > 1 && at(closing) > level.lock - 0.12) closing--;
      upper = at(closing);
    }
    f.part = "bar";
    for (let i = 1; i < rows; i++) if (i !== closing) f.bar(0, at(i), 0, w - 0.05, size, 0.03);
  } else {
    barPlaces(w, build).forEach((x, i) => {
      const u = (x - x0) / w,
        top = edge(u);
      const id = `${spec.section}:${spec.from + i + 1}`;
      const member = build.members[id];
      const metal = id === selected ? m.highlight : m.iron;
      const size = member?.thickness ? member.thickness / 1000 : thick;
      const profile = member?.profile ?? build.profile;
      const length = top - bottom,
        middle = (top + bottom) / 2;
      const depth = depthOf(profile, size, classic);
      // A six-sided bar shows a flat to the front, a little behind its corners.
      uprights.push({ x, core: size / 2, deep: profile === "hex" ? depth * Math.cos(Math.PI / 6) : depth });
      const turned = profile === "round" || profile === "hex";
      f.part = "bar";
      if (turned) f.rod(x, middle, size / 2, length, profile === "round" ? 24 : 6, metal);
      else f.bar(x, middle, 0, size, length, depth, metal);

      if ((member?.tip ?? build.tip !== "none") && !underCrest(build, id)) {
        // Seated on the top face of the rail, also where the rail climbs steeply.
        const slope = slopeAt(u);
        const seat = top + Math.max(0.004, rail * Math.hypot(1, slope) - 0.015 * Math.abs(slope));
        f.part = "tip";
        if (build.tip === "ball") {
          f.turned(x, seat, 0, neck, metal, 12);
          f.place("tip-ball", () => new T.SphereGeometry(0.022, 16, 12), metal, x, seat + 0.044, 0);
        } else f.turned(x, seat, 0, spear, metal, 6);
      }
      if (member?.collar ?? build.rings) {
        // A ring always goes right around its bar, however thick that is.
        const corner = turned ? size / 2 : Math.hypot(size, depth) / 2;
        const grow = Math.max(1, Math.ceil(((corner + 0.0012) / 0.016) * 20) / 20);
        const fitted = collar.map(([r, y]) => [mm(r * grow), y]);
        f.part = "collar";
        for (const y of level.collars) f.turned(x, y, 0, fitted, id === selected ? m.highlight : m.bronze, 12);
      }
      bars.push({ id, x, bottom, top, z: 0 });
    });
    f.part = "midrail";
    f.bar(0, level.middle, 0.009, between, 0.022, 0.035);
  }

  if (build.base) {
    f.part = "panel";
    f.bar(0, (sill + upper) / 2, -0.016, w - 0.05, upper - sill, 0.007);
    f.part = "baserail";
    f.bar(0, upper, 0.006, between, 0.026, 0.04);
  }

  if (build.ornament !== "none") {
    const kind = build.ornament;
    // Ornaments live between the two rows of rings or rails, and clear of the lock.
    const floor = Math.max(classic ? level.collars[0] + 0.036 : level.middle + 0.011, build.base ? upper + 0.013 : 0);
    const ceiling = classic ? level.collars[1] : level.lowest - rail;
    const tall = (ceiling - floor - 4 * pad) / 2;
    const room = w / 2 - (spec.locked ? lockReach : stileWidth - 0.002);
    // Every ornament stands on a bar and ends on the bars `span` places to either side.
    const step = (w - 2 * stileWidth + thick) / (barPlaces(w, build).length + 1);
    const reach = (bars: number, next = thick / 2) => bars * step - next + 0.0015;
    let span = reach(1) < 0.065 ? 2 : 1;
    const medallion = build.layout === "middle" && spec.leaves === 1;
    if (medallion) {
      const wanted = Math.min(w * 0.19, h * 0.13) * (kind === "scroll" ? 1.64 : 1);
      const least = span;
      span = Math.max(least, Math.round(wanted / step));
      while (span > least && reach(span) > room) span--;
    }
    const last = Math.max(0, Math.floor((room - reach(span)) / step + 1e-6));
    const at = medallion ? [0] : carriers(last, Math.max(2 * span + 1, Math.round(0.44 / step)), 2 * span);
    const total = at.length * spec.leaves;
    const barAt = (x: number) => uprights.find((bar) => Math.abs(bar.x - x) < step / 2);
    const { high } = measure(kind, Math.min(reach(span), room), tall, thick / 2);
    const y = Math.min(ceiling - high - 2 * pad, Math.max(floor + high + 2 * pad, h * 0.51));
    at.forEach((bar, i) => {
      // Counted across the whole gate, so that both leaves mirror each other.
      const n = spec.place * at.length + i;
      if (build.layout === "alternate" && Math.min(n, total - 1 - n) % 2) return;
      if (build.layout === "middle" && !medallion && i !== (spec.place ? 0 : at.length - 1)) return;
      const x = bar * step;
      // Measured to the bars as they are, also when one has been changed on its own.
      const own = barAt(x);
      if (!own) return;
      // Reaching the thinner neighbour touches both: the weld just sinks deeper into the other.
      const next = Math.min(...[-span, span].map((way) => barAt(x + way * step)?.core ?? thick / 2));
      f.part = `ornament:${n}`;
      ornament(f, kind, x, y, measure(kind, Math.min(reach(span, next), room), tall, own.core), own.deep);
    });
  }

  if (build.crest && spec.crest) {
    const r = crestSize(h);
    const at = spec.crest === "left" ? x0 + 0.02 : spec.crest === "right" ? x1 - 0.02 : 0;
    const ways = spec.crest === "center" ? [-1, 1] : spec.crest === "left" ? [1] : [-1];
    const under = edge((at - x0) / w);
    // The scrolls rest on the rail: touching it, never cutting through it,
    // whether it is level, falls away from them or climbs under their curls.
    let y = under;
    for (const way of ways)
      for (let t = 0; t <= 1.001; t += 0.025) {
        const [px, py] = curl(t, r);
        const clear = rail + strap(t) + 0.0014;
        for (const side of [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1]) {
          const u = (at + way * px + side * clear - x0) / w;
          y = Math.max(y, edge(u) + clear * Math.sqrt(1 - side * side) - py);
        }
      }
    const top = y + r * 0.55;
    f.part = "crest";
    for (const way of ways) scroll(f, at, y - 0.0015, -0.007, r, way);
    f.bar(at, (under + top) / 2, 0, 0.022, top - under, 0.022, m.bronze);
    f.turned(at, top - 0.004, 0, spear, m.bronze, 6);
  }

  if (spec.handle) {
    const inward = spec.handle === "left" ? 1 : -1;
    const side = spec.handle === "left" ? x0 : x1;
    const x = side + inward * 0.048,
      y = level.lock;
    f.part = "lock";
    // The case is welded to the stile and carries a face plate on top of it.
    f.bar(side + inward * 0.045, y, 0, 0.09, 0.2, 0.058);
    f.bar(x, y, 0.032, 0.06, 0.17, 0.006);
    for (const dy of [-0.07, 0.07]) f.bolt(x, y + dy, 0.0355, 0.006);
    f.bar(x + (spec.pull ? inward * 0.018 : 0), y - 0.042, 0.036, 0.011, 0.024, 0.003, m.inset);
    if (spec.pull) {
      const grip = x - inward * 0.008;
      for (const dy of [-0.05, 0.05]) f.pin(grip, y + dy, 0.035, 0.052, 0.007, m.bronze);
      f.bar(grip, y, 0.056, 0.016, 0.132, 0.012, m.bronze);
    } else {
      f.pin(x, y + 0.025, 0.035, 0.062, 0.015, m.bronze);
      f.bar(x + inward * 0.049, y + 0.025, 0.068, 0.122, 0.022, 0.018, m.bronze);
    }
    // The same from the yard, so that the gate can be opened from inside.
    if (spec.pull) {
      // Nearly flush: the guide post stands close behind a sliding leaf.
      f.bar(x - inward * 0.008, y, -0.0305, 0.016, 0.132, 0.003, m.bronze);
    } else {
      f.bar(x, y, -0.032, 0.06, 0.17, 0.006);
      f.pin(x, y + 0.025, -0.062, -0.035, 0.015, m.bronze);
      f.bar(x + inward * 0.049, y + 0.025, -0.068, 0.122, 0.022, 0.018, m.bronze);
    }
  }
  return bars;
}

/**
 * Barrel hinges at a leaf's pivot. The barrel and its strap swing with the leaf;
 * the lug that carries them stays on the post.
 */
function hinges(f: Fabrication, posts: Fabrication, pivot: number, h: number, top: number, inward: number) {
  f.part = posts.part = "hinge";
  // Both stay below the top rail, also on a low gate with an arched top.
  for (const y of [h * 0.205 + 0.025, Math.min(h * 0.67, top - 0.15)]) {
    f.turned(
      0,
      y,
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
    // The strap stays on the stile, short of the rails that start beside it.
    f.bar(inward * 0.016, y + 0.05, 0.0295, 0.032, 0.026, 0.008);
    f.bolt(inward * 0.018, y + 0.05, 0.034, 0.006);
    posts.bar(pivot - inward * 0.019, y + 0.05, 0, 0.012, 0.03, 0.03);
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
  mesh.name = "wall";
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
  // A sliding leaf runs behind the posts, and further back where there is a wall.
  const behind = build.sections.some((item) => item.lift) ? -0.195 : -0.115;
  const onWall = (item?: Section) => item?.kind === "fence" && item.lift > 0;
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
    fixed.part = "post";
    fixed.bar(x, h / 2, 0, 0.087, h, 0.087);
    fixed.bar(x, 0.014, 0, 0.138, 0.028, 0.138);
    for (const dx of [-0.056, 0.056]) for (const dz of [-0.056, 0.056]) fixed.anchor(x + dx, 0.028, dz);
    postCap(fixed, x, h, build.cap);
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
    const record = (found: Bar[], x: number, y = 0, z = 0) =>
      bars.push(...found.map((bar) => ({ ...bar, x: bar.x + x, bottom: bar.bottom + y, top: bar.top + y, z })));

    if (section.kind === "fence") {
      fixed.origin.set(middle, lift, 0);
      const found = leaf(
        fixed,
        build,
        { width: first, height: h, edge, place: 0, leaves: 1, section: index, from: 0 },
        options.selected,
      );
      fixed.origin.set(0, 0, 0);
      record(found, middle, lift);
      // The field is carried by a bracket at each end of its two rails.
      fixed.part = "bracket";
      for (const [post, inward, u] of [
        [starts[index], 1, 0],
        [starts[index] + span, -1, 1],
      ])
        for (const y of [bottom + 0.025, edge(u)]) {
          fixed.bar(post + inward * 0.054, lift + y, 0, 0.028, 0.032, 0.034);
          fixed.bolt(post + inward * 0.054, lift + y, 0.0175, 0.005);
        }
      if (lift) {
        // The wall runs on to wrap its end posts, and stops short of a gate's leaf.
        const before = build.sections[index - 1],
          after = build.sections[index + 1];
        const past = (next?: Section) => (onWall(next) ? 0 : next ? 0.046 : 0.075);
        const from = starts[index] - past(before),
          to = starts[index] + span + past(after);
        const over = [before ? 0 : 0.012, after ? 0 : 0.012];
        walls.push(
          masonry(to - from, lift - 0.035, 0.2, (from + to) / 2, (lift - 0.035) / 2, m.stone),
          masonry(to - from + over[0] + over[1], 0.04, 0.25, (from + to - over[0] + over[1]) / 2, lift - 0.015, m.coping),
        );
      }
      if (!focused) focus.set(starts[index], height, 0.035);
      return;
    }

    if (!focused) {
      focused = true;
      const nudge = section.kind === "swing" ? 0.1 : section.side === "left" ? -w / 2 + 0.1 : w / 2 - 0.1;
      const handleSide = section.kind === "slide" ? -nudge : nudge;
      focus.set(middle + handleSide, levels(build, h).lock, section.kind === "slide" ? behind + 0.035 : 0.035);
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
          place: 0,
          leaves: 1,
          section: index,
          from: 0,
          locked: true,
          handle: direction > 0 ? "left" : "right",
          pull: true,
          crest: "center",
        },
        options.selected,
      );
      // Wheels under the leaf, running on the ground track.
      f.part = "wheel";
      for (const x of [-w * 0.36, w * 0.36])
        f.place("wheel", () => new T.CylinderGeometry(0.036, 0.036, 0.03, 20).rotateX(Math.PI / 2), m.inset, x, 0.046, 0);
      group.add(f.finish());
      group.position.set(middle, 0, behind);
      root.add(group);
      record(found, middle, 0, behind);
      // Far enough for the closing edge to clear the passage.
      const travel = direction * (w + 0.04);
      movers.push((value) => (group.position.x = middle + travel * value));
      slides.push({ from: left, to: right, travel });
      fixed.part = "track";
      fixed.bar(middle + (direction * w) / 2, 0.008, behind, w * 2, 0.016, 0.035, m.inset);
      // A guide post stands behind the post the leaf slides past and steadies it
      // with a roller, at the height of the top rail so it passes above the rings.
      const gx = middle + direction * (w / 2 + 0.047),
        gy = levels(build, h).lowest + 0.012,
        gz = behind - 0.06;
      fixed.part = "guide";
      fixed.bar(gx, (gy - 0.035) / 2, gz, 0.05, gy - 0.035, 0.05, m.inset);
      fixed.bar(gx, 0.008, gz, 0.1, 0.016, 0.07, m.inset);
      fixed.place("guide", () => new T.CylinderGeometry(0.034, 0.034, 0.07, 18), m.bronze, gx, gy, gz);
      // The closing edge runs into two forks carried by the other post.
      const closing = direction > 0 ? starts[index] : starts[index] + span;
      const reach = -0.0435 - (behind - 0.034);
      fixed.part = "catch";
      for (const y of [0.16, Math.min(h * 0.66, levels(build, h).lowest - 0.09)]) {
        fixed.bar(closing + direction * 0.043, y, -0.0435 - reach / 2, 0.014, 0.05, reach, m.inset);
        for (const z of [behind + 0.029, behind - 0.031])
          fixed.bar(closing + direction * 0.062, y, z, 0.03, 0.05, 0.006, m.inset);
      }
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
          place: second ? 1 : 0,
          leaves: sides.length,
          section: index,
          from: numbered,
          locked: true,
          handle: single ? (side < 0 ? "right" : "left") : second ? "left" : undefined,
          crest: single ? "center" : second ? "left" : "right",
        },
        options.selected,
      );
      numbered += found.length;
      const offset = (-side * first) / 2;
      // The leaf without the lock is held by a drop bolt on its yard face.
      const bolted = !single && !second;
      const boltAt = first / 2 - stileWidth / 2;
      if (bolted) {
        f.part = "dropbolt";
        for (const y of [0.15, 0.34]) f.bar(boltAt, y, -0.035, 0.03, 0.022, 0.02, m.inset);
      }
      const mesh = f.finish();
      mesh.position.x = offset;
      pivot.add(mesh);
      const joint = new Fabrication(m);
      hinges(joint, fixed, pivot.position.x, h, edge(side < 0 ? 0 : 1), -side);
      pivot.add(joint.finish());
      root.add(pivot);
      record(found, pivot.position.x + offset);
      movers.push((value) => (pivot.rotation.y = -side * value * Math.PI * 0.49));
      if (bolted) {
        const rod = new Fabrication(m);
        rod.part = "dropbolt";
        rod.bar(boltAt, 0.215, -0.036, 0.015, 0.41, 0.015, m.bronze);
        rod.bar(boltAt, 0.41, -0.052, 0.022, 0.022, 0.024, m.bronze);
        const bolt = rod.finish();
        bolt.position.x = offset;
        pivot.add(bolt);
        // Lifted out of its socket before the leaf has moved far.
        movers.push((value) => (bolt.position.y = 0.05 * Math.min(1, value * 10)));
        fixed.part = "socket";
        fixed.bar(pivot.position.x + offset + boltAt, 0.005, -0.036, 0.04, 0.01, 0.04, m.inset);
      }
    }
    if (single) {
      // The keeper on the post that the latch closes into.
      const post = sides[0] < 0 ? starts[index] + span : starts[index];
      fixed.part = "keeper";
      fixed.bar(post + sides[0] * 0.0485, levels(build, h).lock, 0, 0.012, 0.09, 0.04, m.inset);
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
        else if (item instanceof T.Mesh && item.userData.fitted) item.geometry.dispose();
      });
      walls.forEach((wall) => wall.geometry.dispose());
      own?.dispose();
    },
  };
}
