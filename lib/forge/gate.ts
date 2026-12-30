// The ornamental gate of the opening scene, drawn as centre lines and forged into bars.
// It is an illustration, not a product: the firm's real work is in the gallery.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Part = "left" | "right" | "frame";

/** One bar: where it runs, and when it is forged (on the scene's 0 → 1.3 clock). */
export type Member = { curve: T.Curve<T.Vector3>; part: Part; start: number; dur: number };

const iron = new T.Color("#5c6064");
const gilt = new T.Color("#a07c48");

/** Height of the arched top rail: low at the hinges, highest where the leaves meet. */
const arch = (x: number) => 1.9 + 0.62 * T.MathUtils.smoothstep(1 - Math.abs(x) / 2, 0, 1);

type XY = [number, number];

function spiral(cx: number, cy: number, radius: number, from: number, turn: 1 | -1, turns = 1.45): XY[] {
  return Array.from({ length: 34 }, (_, i) => {
    const t = i / 33,
      angle = from + turn * turns * Math.PI * 2 * t,
      r = radius * (1 - 0.74 * t);
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  });
}

export function forgeGate() {
  const members: Member[] = [];
  const pieces: Record<Part, T.BufferGeometry[]> = { left: [], right: [], frame: [] };

  /** Stamps a finished piece with the moment each of its points appears. */
  function stamp(part: Part, source: T.BufferGeometry, color: T.Color, start: number, dur: number, along?: number) {
    const geometry = source.index ? source.toNonIndexed() : source;
    // Flat facets catch the light the way square and hammered bar does.
    geometry.computeVertexNormals();
    const count = geometry.getAttribute("position").count;
    const uv = geometry.getAttribute("uv");
    geometry.setAttribute(
      "along",
      new T.Float32BufferAttribute(Array.from({ length: count }, (_, i) => along ?? uv.getX(i)), 1),
    );
    geometry.setAttribute(
      "birth",
      new T.Float32BufferAttribute(Array.from({ length: count }, () => [start, dur]).flat(), 2),
    );
    geometry.setAttribute(
      "color",
      new T.Float32BufferAttribute(Array.from({ length: count }, () => [color.r, color.g, color.b]).flat(), 3),
    );
    geometry.deleteAttribute("uv");
    pieces[part].push(geometry);
  }

  function bar(
    part: Part,
    points: XY[],
    radius: number,
    start: number,
    dur: number,
    { z = 0, closed = false, color = iron, sides = 6 } = {},
  ) {
    const places = points.map(([x, y]) => new T.Vector3(x, y, z));
    const curve =
      places.length === 2
        ? new T.LineCurve3(places[0], places[1])
        : new T.CatmullRomCurve3(places, closed, "centripetal");
    const segments = Math.round(T.MathUtils.clamp(curve.getLength() * 42, 6, 180));
    stamp(part, new T.TubeGeometry(curve, segments, radius, sides, closed), color, start, dur);
    members.push({ curve, part, start, dur });
  }

  function ornament(part: Part, geometry: T.BufferGeometry, x: number, y: number, z: number, at: number, color = gilt) {
    geometry.translate(x, y, z);
    stamp(part, geometry, color, at, 0.02, 0);
  }

  /** A bar ending in a curl, finished with a forged bead. */
  function scroll(part: Part, points: XY[], radius: number, start: number, dur: number, z = 0.03) {
    bar(part, points, radius, start, dur, { z });
    const [x, y] = points[points.length - 1];
    ornament(part, new T.IcosahedronGeometry(radius * 1.9, 0), x, y, z, start + dur, iron);
  }

  for (const part of ["left", "right"] as const) {
    const side = part === "left" ? 1 : -1;
    const mirror = (points: XY[]): XY[] => points.map(([x, y]) => [x * side, y]);
    const run = (from: number, to: number, y: (x: number) => number): XY[] =>
      Array.from({ length: 25 }, (_, i) => {
        const x = from + ((to - from) * i) / 24;
        return [x * side, y(x)];
      });

    // Frame and rails.
    for (const [x, radius] of [
      [-1.97, 0.036],
      [-0.055, 0.03],
    ])
      bar(part, mirror([[x, 0.1], [x, arch(x)]]), radius, 0.06, 0.16, { sides: 4 });
    bar(part, run(-1.97, -0.055, arch), 0.032, 0.14, 0.18, { sides: 4 });
    bar(part, run(-1.97, -0.055, (x) => arch(x) - 0.17), 0.019, 0.2, 0.18, { sides: 4 });
    bar(part, mirror([[-1.97, 0.14], [-0.055, 0.14]]), 0.032, 0.1, 0.16, { sides: 4 });
    bar(part, mirror([[-1.97, 0.52], [-0.055, 0.52]]), 0.022, 0.18, 0.16, { sides: 4 });

    // Upright bars with gilded spear tips, forged from the middle outwards.
    for (let i = 0; i < 7; i++) {
      const x = -0.3 - i * 0.24,
        start = 0.24 + i * 0.035,
        top = arch(x) + 0.14;
      bar(part, mirror([[x, 0.14], [x, top]]), 0.015, start, 0.18, { sides: 4 });
      ornament(part, new T.ConeGeometry(0.038, 0.15, 4), x * side, top + 0.07, 0, start + 0.18);
      ornament(part, new T.TorusGeometry(0.026, 0.01, 4, 8).rotateX(Math.PI / 2), x * side, top - 0.005, 0, start + 0.18);
    }

    // A frieze of rings under the top rail.
    for (let i = 0; i < 8; i++) {
      const x = -0.18 - i * 0.24,
        y = arch(x) - 0.085;
      const ring = Array.from({ length: 16 }, (_, j): XY => {
        const angle = (j / 16) * Math.PI * 2;
        return [x + Math.cos(angle) * 0.058, y + Math.sin(angle) * 0.058];
      });
      bar(part, mirror(ring), 0.011, 0.56 + i * 0.018, 0.12, { closed: true, color: gilt });
    }

    // The lyre: two large volutes and two small ones in the middle of the leaf.
    const c = -1.02;
    for (const flip of [1, -1]) {
      const at = (points: XY[]) => mirror(points.map(([x, y]) => [c + (x - c) * flip, y]));
      scroll(
        part,
        at([[c - 0.015, 0.54], [c - 0.3, 0.68], [c - 0.57, 0.98], ...spiral(c - 0.42, 1.36, 0.245, Math.PI, -1, 1.6)]),
        0.024,
        0.4,
        0.3,
        0.035,
      );
      scroll(
        part,
        at([[c - 0.01, 0.82], [c - 0.02, 1.18], [c - 0.025, 1.46], ...spiral(c - 0.165, 1.66, 0.135, 0, 1)]),
        0.019,
        0.52,
        0.24,
        -0.02,
      );
      // Small curls in the band above the ground.
      for (const x of [-1.62, -1.02, -0.42])
        scroll(
          part,
          mirror([
            [x, 0.16],
            [x - 0.012 * flip, 0.25],
            ...spiral(x - 0.105 * flip, 0.34, 0.093, flip > 0 ? 0 : Math.PI, flip > 0 ? 1 : -1),
          ]),
          0.014,
          0.62 + (x + 1.62) * 0.05,
          0.2,
        );
    }
    for (const y of [0.55, 0.85]) ornament(part, new T.BoxGeometry(0.085, 0.07, 0.11), c * side, y, 0.01, 0.72);

    // The crest, where the two leaves meet.
    scroll(part, mirror([[-0.07, arch(0) + 0.02], [-0.1, arch(0) + 0.14], ...spiral(-0.3, arch(0) + 0.2, 0.19, 0, 1, 1.5)]), 0.022, 0.72, 0.22, 0);
    scroll(part, mirror([[-0.055, arch(0) + 0.1], [-0.05, arch(0) + 0.34], ...spiral(-0.17, arch(0) + 0.45, 0.11, 0, 1)]), 0.016, 0.8, 0.2, 0);
    ornament(part, new T.ConeGeometry(0.052, 0.3, 4), -0.055 * side, arch(0) + 0.6, 0, 0.98);
    bar(part, mirror([[-0.055, arch(0)], [-0.055, arch(0) + 0.46]]), 0.018, 0.74, 0.2, { sides: 4 });
  }

  // Posts.
  for (const x of [-2.13, 2.13]) {
    bar("frame", [[x, 0], [x, 2.36]], 0.105, 0, 0.16, { sides: 4 });
    for (const y of [0.06, 2.34])
      ornament("frame", new T.BoxGeometry(0.22, 0.09, 0.22), x, y, 0, y > 1 ? 0.16 : 0.01, iron);
    ornament("frame", new T.IcosahedronGeometry(0.115, 1), x, 2.5, 0, 0.18);
  }

  const geometry = {
    left: mergeGeometries(pieces.left)!,
    right: mergeGeometries(pieces.right)!,
    frame: mergeGeometries(pieces.frame)!,
  };
  Object.values(pieces)
    .flat()
    .forEach((piece) => piece.dispose());
  return { members, geometry };
}
