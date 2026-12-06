import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  fencePanels,
  type Finish,
  type GateDesign,
  type Panel,
} from "../catalog";

export const signature: GateDesign = {
  style: "classic",
  finish: "black",
  width: 380,
  height: 180,
  ornament: true,
  motif: "scroll",
  cap: "sphere",
  product: "gate",
  mechanism: "swing",
};
export type Part =
  "flat" | "sphere" | "pyramid" | "none" | "scroll" | "diamond";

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

export function forgeMaterials(finish: Finish) {
  const [color, metalness, roughness] = recipes[finish];
  const texture = grain();
  const iron = new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    bumpMap: texture,
    bumpScale: 0.00065,
  });
  const bronze = new T.MeshStandardMaterial({
    color: "#a78051",
    metalness: 0.93,
    roughness: 0.29,
    bumpMap: texture,
    bumpScale: 0.00035,
  });
  const inset = new T.MeshStandardMaterial({
    color: "#282922",
    metalness: 0.65,
    roughness: 0.48,
  });
  return {
    iron,
    bronze,
    inset,
    dispose() {
      iron.dispose();
      bronze.dispose();
      inset.dispose();
      texture.dispose();
    },
  };
}
type Metals = ReturnType<typeof forgeMaterials>;

// Bake static pieces together by material; only leaves and individual fence bays need transforms.
class Fabrication {
  private batches = new Map<T.Material, T.BufferGeometry[]>();
  constructor(readonly metals: Metals) {}
  add(
    shape: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    material: T.Material = this.metals.iron,
    rotation = 0,
  ) {
    shape.rotateZ(rotation);
    shape.translate(x, y, z);
    const geometry = shape.index ? shape.toNonIndexed() : shape;
    if (geometry !== shape) shape.dispose();
    const batch = this.batches.get(material) ?? [];
    batch.push(geometry);
    this.batches.set(material, batch);
  }
  bar(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material = this.metals.iron,
    angle = 0,
  ) {
    const bevel = Math.min(0.0027, w * 0.16, h * 0.16, d * 0.16);
    this.add(
      new RoundedBoxGeometry(w, h, d, 1, bevel),
      x,
      y,
      z,
      material,
      angle,
    );
  }
  turned(
    x: number,
    y: number,
    z: number,
    profile: number[][],
    material = this.metals.iron,
    segments = 22,
  ) {
    this.add(
      new T.LatheGeometry(
        profile.map(([r, h]) => new T.Vector2(r, h)),
        segments,
      ),
      x,
      y,
      z,
      material,
    );
  }
  bolt(x: number, y: number, z: number, r = 0.009) {
    const washer = new T.CylinderGeometry(
      r * 1.35,
      r * 1.35,
      0.003,
      16,
    ).rotateX(Math.PI / 2);
    this.add(washer, x, y, z, this.metals.inset);
    this.add(
      new T.CylinderGeometry(r, r, 0.009, 6).rotateX(Math.PI / 2),
      x,
      y,
      z + 0.004,
      this.metals.bronze,
    );
  }
  finish() {
    const group = new T.Group();
    for (const [material, parts] of this.batches) {
      const combined = mergeGeometries(parts)!;
      parts.forEach((item) => item.dispose());
      const mesh = new T.Mesh(combined, material);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}

function cap(f: Fabrication, x: number, h: number, kind: Part) {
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
    f.add(new T.SphereGeometry(0.044, 24, 16), x, h + 0.079, 0, brass);
  } else if (kind === "pyramid") {
    f.add(
      new T.ConeGeometry(0.074, 0.057, 4).rotateY(Math.PI / 4),
      x,
      h + 0.043,
      0,
      brass,
    );
  } else f.bar(x, h + 0.023, 0, 0.112, 0.019, 0.112);
}

function scroll(
  f: Fabrication,
  x: number,
  y: number,
  z: number,
  s: number,
  mirror: number,
) {
  // A tapered rectangular iron strap follows a spiral, flaring into the forged end.
  const shape = new T.Shape(),
    a: T.Vector2[] = [],
    b: T.Vector2[] = [];
  const point = (t: number) => {
    const angle = t * Math.PI * 2.35,
      radius = s * (1 - 0.89 * t);
    return new T.Vector2(
      mirror * (s - radius * Math.cos(angle)),
      radius * Math.sin(angle),
    );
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
  const outline = [...a, ...b.reverse()];
  shape.moveTo(outline[0].x, outline[0].y);
  outline.slice(1).forEach((p) => shape.lineTo(p.x, p.y));
  shape.closePath();
  f.add(
    new T.ExtrudeGeometry(shape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelSize: 0.0014,
      bevelThickness: 0.0014,
      bevelSegments: 2,
      steps: 1,
    }),
    x,
    y,
    z,
  );
}

function ornament(f: Fabrication, kind: Part, x: number, y: number, r: number) {
  if (kind === "scroll") {
    scroll(f, x, y, 0.018, r, 1);
    scroll(f, x, y, 0.018, r, -1);
    f.bar(x, y, 0.026, 0.025, 0.039, 0.025, f.metals.bronze);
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

function leaf(
  m: Metals,
  panel: Panel,
  w: number,
  h: number,
  edge: (u: number) => number,
  hardware: boolean,
) {
  const f = new Fabrication(m),
    bottom = 0.055;
  const curved = panel.style === "classic";
  const x0 = -w / 2,
    x1 = w / 2;
  for (const x of [x0 + 0.018, x1 - 0.018]) {
    const top = edge(x < 0 ? 0 : 1);
    f.bar(x, (bottom + top) / 2, 0, 0.036, top - bottom, 0.051);
  }
  f.bar(0, bottom + 0.025, 0, w, 0.05, 0.052);
  const segments = curved ? 24 : 1;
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
  if (panel.style === "privacy") {
    const rows = Math.max(5, Math.round(h / 0.102)),
      step = (edge(0) - bottom - 0.075) / rows;
    for (let i = 0; i < rows; i++) {
      const thickness = panel.members?.[`privacy-${i + 1}`]?.thickness;
      f.bar(
        0,
        bottom + 0.05 + step * (i + 0.5),
        -0.002,
        w - 0.058,
        thickness ? Math.min(step - 0.003, thickness / 1000) : step - 0.012,
        0.028,
      );
    }
  } else {
    const count = Math.max(3, Math.round(w / (curved ? 0.127 : 0.089)));
    for (let i = 1; i < count; i++) {
      const u = i / count,
        x = x0 + w * u,
        top = edge(u);
      const member = panel.members?.[`${panel.style}-${i}`];
      const thick = (member?.thickness ?? (curved ? 17 : 26)) / 1000;
      const profile = member?.profile;
      if (profile === "round" || profile === "hex") {
        const radius = thick / 2;
        const geometry = new T.CylinderGeometry(radius, radius, top - bottom, profile === "round" ? 32 : 6);
        geometry.rotateY(Math.PI / 2);
        if (profile === "hex") {
          const facets = geometry.toNonIndexed();
          facets.computeVertexNormals();
          geometry.dispose();
          f.add(facets, x, (top + bottom) / 2, 0);
        } else {
          f.add(geometry, x, (top + bottom) / 2, 0);
        }
      } else {
        const depth = profile === "square" ? thick : profile === "flat" ? thick / 4 : curved ? 0.024 : 0.048;
        f.bar(x, (top + bottom) / 2, 0, thick, top - bottom, depth);
      }
      if (member?.tip ?? curved) {
        f.turned(
          x,
          top + 0.018,
          0,
          [
            [0.013, 0],
            [0.017, 0.006],
            [0.011, 0.012],
            [0.009, 0.023],
            [0.022, 0.044],
            [0.016, 0.055],
            [0.001, 0.107],
          ],
          m.iron,
          6,
        );
      }
      if (member?.collar ?? curved) {
        for (const y of [h * 0.22, h * 0.69]) {
          f.turned(
            x,
            y,
            0,
            [
              [0.014, 0],
              [0.019, 0.005],
              [0.016, 0.01],
              [0.016, 0.027],
              [0.019, 0.032],
              [0.013, 0.036],
            ],
            m.bronze,
            12,
          );
        }
      }
    }
    f.bar(0, h * 0.205, 0.009, w - 0.035, 0.022, 0.035);
  }
  if (panel.ornament || panel.ornaments) {
    const count = Math.max(1, Math.round(w / 0.46)),
      r = Math.min((w / count) * 0.22, h * 0.091);
    for (let i = 0; i < count; i++) {
      const motif = panel.ornaments?.[i+1] ?? (panel.ornament ? panel.motif ?? "scroll" : "none");
      if (motif === "none") continue;
      ornament(
        f,
        motif,
        x0 + ((i + 0.5) * w) / count,
        h * 0.51,
        r,
      );
    }
  }
  if (hardware) {
    const x = x0 + 0.072,
      y = h * 0.51;
    f.bar(x, y, 0.035, 0.092, 0.225, 0.023, m.iron);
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
    f.bar(x + 0.06, y + 0.029, 0.083, 0.15, 0.024, 0.026, m.bronze);
    f.bar(x, y - 0.05, 0.05, 0.012, 0.026, 0.008, m.inset);
  }
  return f.finish();
}

export function buildIron(design: GateDesign) {
  const m = forgeMaterials(design.finish),
    root = new T.Group(),
    sections: T.Group[] = [],
    moving: T.Group[] = [];
  const fence = design.product === "fence",
    slide = !fence && design.mechanism === "slide";
  const panels = fence ? fencePanels(design) : [design],
    span = design.width / 100,
    h = design.height / 100,
    width = span * panels.length;
  const fixed = new Fabrication(m);
  for (let i = 0; i <= panels.length; i++) {
    const x = i * span - width / 2;
    fixed.bar(x, h / 2, 0, 0.087, h, 0.087);
    fixed.bar(x, 0.014, 0, 0.138, 0.028, 0.138);
    cap(fixed, x, h, design.cap ?? "pyramid");
    for (const dx of [-0.052, 0.052]) fixed.bolt(x + dx, 0.023, 0.052, 0.006);
  }
  root.add(fixed.finish());
  panels.forEach((p, i) => {
    const left = i * span - width / 2 + 0.065,
      right = left + span - 0.13;
    const profile = (u: number) =>
      p.style === "classic"
        ? h * (0.735 + (0.23 * (1 - Math.cos(2 * Math.PI * u))) / 2)
        : h - 0.085;
    const section = new T.Group();
    section.userData.panel = i;
    sections.push(section);
    root.add(section);
    if (fence || slide) {
      const mesh = leaf(m, p, right - left, h, profile, slide);
      mesh.position.x = (left + right) / 2;
      section.add(mesh);
      if (slide) moving.push(section);
    } else {
      for (const side of [-1, 1]) {
        const pivot = new T.Group(),
          w = (right - left) / 2 - 0.006;
        pivot.position.x = side < 0 ? left : right;
        const mesh = leaf(
          m,
          p,
          w,
          h,
          (u) => profile((u + (side > 0 ? 1 : 0)) / 2),
          side > 0,
        );
        mesh.position.x = (-side * w) / 2;
        pivot.add(mesh);
        const hinge = new Fabrication(m);
        for (const level of [0.18, 0.67]) {
          hinge.turned(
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
            m.bronze,
          );
          hinge.bar(-side * 0.04, h * level + 0.05, 0.012, 0.085, 0.023, 0.02);
          hinge.bolt(-side * 0.067, h * level + 0.05, 0.027, 0.006);
        }
        pivot.add(hinge.finish());
        section.add(pivot);
        moving.push(pivot);
      }
    }
  });
  return {
    root,
    sections,
    width,
    height: h,
    open(value: number) {
      moving.forEach((item, i) => {
        if (slide) item.position.x = width * 0.96 * value;
        else item.rotation.y = (i === 0 ? 1 : -1) * value * Math.PI * 0.49;
      });
    },
    dispose() {
      root.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      m.dispose();
    },
  };
}

// Thumbnails use the same fabrication functions as the installed parts.
export function studyPart(kind: Part) {
  const m = forgeMaterials("black"),
    f = new Fabrication(m);
  if (kind === "flat" || kind === "sphere" || kind === "pyramid") {
    f.bar(0, 0.045, 0, 0.087, 0.09, 0.087);
    cap(f, 0, 0.09, kind);
  } else if (kind === "none") f.bar(0, 0.085, 0, 0.026, 0.17, 0.035);
  else ornament(f, kind, 0, 0.12, 0.08);
  const root = f.finish();
  return {
    root,
    dispose() {
      root.traverse((o) => {
        if (o instanceof T.Mesh) o.geometry.dispose();
      });
      m.dispose();
    },
  };
}
