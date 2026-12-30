// The ornamental gate of the opening scene, drawn as centre lines and forged into bars.
// It is an illustration, not a product: the firm's real work is in the gallery.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { barAlong, curveThrough, flat, leaf, spearPoint, spiral, twistedBar, type XY } from "./iron";

export type Part = "left" | "right" | "frame";

/** One bar: where it runs, and when it is forged (on the scene's 0 → 1.3 clock). */
export type Member = { curve: T.Curve<T.Vector3>; part: Part; start: number; dur: number };

// Blacked iron, and brass for the accents.
const iron = new T.Color("#34363a");
const gilt = new T.Color("#b8914f");

/** Height of the arched top rail: low at the hinges, highest where the leaves meet. */
const arch = (x: number) => 1.9 + 0.62 * T.MathUtils.smoothstep(1 - Math.abs(x) / 2, 0, 1);

export function forgeGate() {
  const members: Member[] = [];
  const pieces: Record<Part, T.BufferGeometry[]> = { left: [], right: [], frame: [] };

  /** Stamps a finished piece with the moment each of its points appears. */
  function stamp(
    part: Part,
    geometry: T.BufferGeometry,
    color: T.Color,
    start: number,
    dur: number,
    along?: Float32Array,
  ) {
    const count = geometry.getAttribute("position").count;
    geometry.setAttribute("along", new T.BufferAttribute(along ?? new Float32Array(count), 1));
    geometry.setAttribute(
      "birth",
      new T.Float32BufferAttribute(Array.from({ length: count }, () => [start, dur]).flat(), 2),
    );
    geometry.setAttribute(
      "color",
      new T.Float32BufferAttribute(Array.from({ length: count }, () => [color.r, color.g, color.b]).flat(), 3),
    );
    pieces[part].push(geometry);
  }

  function bar(
    part: Part,
    points: XY[],
    radius: number,
    start: number,
    dur: number,
    { z = 0, closed = false, color = iron, sides = 8 } = {},
  ) {
    const curve = curveThrough(
      points.map(([x, y]) => new T.Vector3(x, y, z)),
      closed,
    );
    const { geometry, along } = barAlong(curve, radius, sides, closed);
    stamp(part, geometry, color, start, dur, along);
    members.push({ curve, part, start, dur });
  }

  function ornament(part: Part, geometry: T.BufferGeometry, x: number, y: number, z: number, at: number, color = iron) {
    const piece = flat(geometry);
    piece.translate(x, y, z);
    stamp(part, piece, color, at, 0.02);
  }

  /** A bar ending in a curl, finished with a forged bead. */
  function scroll(part: Part, points: XY[], radius: number, start: number, dur: number, z = 0.03) {
    bar(part, points, radius, start, dur, { z });
    const [x, y] = points[points.length - 1];
    ornament(part, new T.SphereGeometry(radius * 1.7, 10, 8), x, y, z, start + dur);
  }

  /** The band a smith wraps where two bars meet. */
  const collar = (part: Part, x: number, y: number, at: number, z = 0) =>
    ornament(part, new T.BoxGeometry(0.052, 0.036, 0.062), x, y, z, at);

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
      [-1.97, 0.042],
      [-0.055, 0.034],
    ])
      bar(part, mirror([[x, 0.1], [x, arch(x)]]), radius, 0.06, 0.16, { sides: 4 });
    bar(part, run(-1.97, -0.055, arch), 0.036, 0.14, 0.18, { sides: 4 });
    bar(part, run(-1.97, -0.055, (x) => arch(x) - 0.17), 0.022, 0.2, 0.18, { sides: 4 });
    bar(part, mirror([[-1.97, 0.14], [-0.055, 0.14]]), 0.036, 0.1, 0.16, { sides: 4 });
    bar(part, mirror([[-1.97, 0.52], [-0.055, 0.52]]), 0.026, 0.18, 0.16, { sides: 4 });
    // Rivets along the bottom rail.
    for (let i = 0; i < 8; i++)
      ornament(part, new T.SphereGeometry(0.012, 8, 6), (-0.3 - i * 0.22) * side, 0.14, 0.038, 0.28, gilt);

    // Upright bars with spear points, forged from the middle outwards. Every other one is twisted.
    for (let i = 0; i < 7; i++) {
      const x = -0.3 - i * 0.24,
        start = 0.24 + i * 0.035,
        top = arch(x) + 0.14;
      if (i % 2) {
        const twisted = twistedBar(x * side, 0.14, top, 0.015, 0, 2 * side);
        stamp(part, twisted.geometry, iron, start, 0.18, twisted.along);
        members.push({
          curve: new T.LineCurve3(new T.Vector3(x * side, 0.14, 0), new T.Vector3(x * side, top, 0)),
          part,
          start,
          dur: 0.18,
        });
      } else bar(part, mirror([[x, 0.14], [x, top]]), 0.017, start, 0.18);
      ornament(part, spearPoint(0.19, 0.085), x * side, top - 0.005, 0, start + 0.18, gilt);
      ornament(part, new T.TorusGeometry(0.027, 0.01, 6, 14).rotateX(Math.PI / 2), x * side, top - 0.012, 0, start + 0.18, gilt);
      collar(part, x * side, 0.52, start + 0.12);
      collar(part, x * side, arch(x) - 0.17, start + 0.16);
    }

    // A frieze of rings under the top rail.
    for (let i = 0; i < 8; i++) {
      const x = -0.18 - i * 0.24,
        y = arch(x) - 0.085;
      const ring = Array.from({ length: 16 }, (_, j): XY => {
        const angle = (j / 16) * Math.PI * 2;
        return [x + Math.cos(angle) * 0.06, y + Math.sin(angle) * 0.06];
      });
      bar(part, mirror(ring), 0.012, 0.56 + i * 0.018, 0.12, { closed: true, color: gilt });
    }

    // The lyre: two large volutes and two small ones in the middle of the leaf.
    const c = -1.02;
    for (const flip of [1, -1]) {
      const at = (points: XY[]) => mirror(points.map(([x, y]) => [c + (x - c) * flip, y]));
      scroll(
        part,
        at([[c - 0.015, 0.54], [c - 0.3, 0.68], [c - 0.57, 0.98], ...spiral(c - 0.42, 1.36, 0.245, Math.PI, -1, 1.6)]),
        0.025,
        0.4,
        0.3,
        0.036,
      );
      scroll(
        part,
        at([[c - 0.01, 0.82], [c - 0.02, 1.18], [c - 0.025, 1.46], ...spiral(c - 0.165, 1.66, 0.135, 0, 1)]),
        0.02,
        0.52,
        0.24,
        -0.022,
      );
      // Leaves springing from the stem.
      for (const [y, lean, size] of [
        [0.86, 0.95, 0.2],
        [1.16, 0.6, 0.15],
      ]) {
        const piece = leaf(size, size * 0.52);
        piece.rotateZ(lean * flip * side);
        ornament(part, piece, (c - 0.035 * flip) * side, y, 0.045, 0.74);
      }
      // Small curls in the band above the ground.
      for (const x of [-1.62, -1.02, -0.42])
        scroll(
          part,
          mirror([
            [x, 0.16],
            [x - 0.012 * flip, 0.25],
            ...spiral(x - 0.105 * flip, 0.34, 0.093, flip > 0 ? 0 : Math.PI, flip > 0 ? 1 : -1),
          ]),
          0.015,
          0.62 + (x + 1.62) * 0.05,
          0.2,
        );
    }
    for (const y of [0.55, 0.85, 1.46]) ornament(part, new T.BoxGeometry(0.09, 0.06, 0.12), c * side, y, 0.008, 0.72);
    // A rosette at the heart of each lyre.
    ornament(part, new T.TorusGeometry(0.05, 0.014, 8, 18), c * side, 1.12, 0.05, 0.78, gilt);
    ornament(part, new T.SphereGeometry(0.028, 12, 10), c * side, 1.12, 0.055, 0.8, gilt);

    // The crest, where the two leaves meet.
    scroll(part, mirror([[-0.07, arch(0) + 0.02], [-0.1, arch(0) + 0.14], ...spiral(-0.3, arch(0) + 0.2, 0.19, 0, 1, 1.5)]), 0.023, 0.72, 0.22, 0);
    scroll(part, mirror([[-0.055, arch(0) + 0.1], [-0.05, arch(0) + 0.34], ...spiral(-0.17, arch(0) + 0.45, 0.11, 0, 1)]), 0.017, 0.8, 0.2, 0);
    ornament(part, spearPoint(0.36, 0.13), -0.055 * side, arch(0) + 0.45, 0, 0.98, gilt);
    bar(part, mirror([[-0.055, arch(0)], [-0.055, arch(0) + 0.46]]), 0.019, 0.74, 0.2, { sides: 4 });
    const crest = leaf(0.26, 0.13);
    crest.rotateZ(0.7 * side);
    ornament(part, crest, -0.09 * side, arch(0) + 0.03, 0.03, 0.96);

    // Hinges, and the lock with its handle where the leaves meet.
    for (const y of [0.3, 1.66])
      ornament(part, new T.CylinderGeometry(0.036, 0.036, 0.13, 12), -2.03 * side, y, 0, 0.3);
    ornament(part, new T.BoxGeometry(0.1, 0.2, 0.07), -0.105 * side, 1.0, 0, 0.5);
    ornament(part, new T.CylinderGeometry(0.012, 0.012, 0.09, 8).rotateX(Math.PI / 2), -0.11 * side, 1.03, 0.07, 0.5, gilt);
    ornament(part, new T.SphereGeometry(0.026, 12, 10), -0.11 * side, 1.03, 0.115, 0.52, gilt);
  }

  // The posts the leaves hang from.
  for (const x of [-2.1, 2.1]) {
    bar("frame", [[x, 0], [x, 2.02]], 0.078, 0, 0.16, { sides: 4 });
    ornament("frame", new T.BoxGeometry(0.15, 0.05, 0.15), x, 2.035, 0, 0.16);
    ornament("frame", new T.SphereGeometry(0.062, 14, 10), x, 2.11, 0, 0.18, gilt);
  }
  // Railings on the walls either side.
  for (const side of [-1, 1]) {
    const run = (points: XY[]): XY[] => points.map(([x, y]) => [x * side, y]);
    for (const y of [0.74, 1.34]) bar("frame", run([[2.82, y], [6.4, y]]), 0.022, 0.12, 0.3, { sides: 4 });
    for (let i = 0; i < 19; i++) {
      const x = 2.9 + i * 0.19,
        top = 1.52 + (i % 2 ? 0 : 0.08);
      bar("frame", run([[x, 0.66], [x, top]]), 0.013, 0.14 + i * 0.012, 0.16, { sides: 4 });
      ornament("frame", spearPoint(0.12, 0.058), x * side, top, 0, 0.3 + i * 0.012, gilt);
    }
    for (let i = 0; i < 6; i++) {
      const x = 3.1 + i * 0.57;
      for (const flip of [1, -1])
        bar(
          "frame",
          run([[x, 0.76], ...spiral(x + 0.1 * flip, 0.94, 0.1, flip > 0 ? Math.PI : 0, flip > 0 ? -1 : 1)]),
          0.012,
          0.45 + i * 0.03,
          0.2,
        );
    }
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
