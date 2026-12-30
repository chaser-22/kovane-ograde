// The wrought iron of the model house: fences, gate leaves, the stair rail and
// the pieces on the terrace.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { barAlong, curveThrough, flat, leaf, spearPoint, spiral, twistedBar, type XY } from "../forge/iron";

type Spot = [number, number, number];

/** Collects pieces and hands them back as one mesh's worth of geometry. */
export function smith() {
  const pieces: T.BufferGeometry[] = [];
  const bar = (points: Spot[], radius: number, sides = 6, closed = false) => {
    const curve = curveThrough(
      points.map((p) => new T.Vector3(...p)),
      closed,
    );
    pieces.push(barAlong(curve, radius, sides, closed, 26).geometry);
  };
  return {
    bar,
    /** A bar drawn in a vertical plane at depth `z`. */
    flatBar(points: XY[], radius: number, z = 0, sides = 6) {
      bar(
        points.map(([x, y]) => [x, y, z]),
        radius,
        sides,
      );
    },
    add(geometry: T.BufferGeometry, x = 0, y = 0, z = 0) {
      const piece = flat(geometry);
      piece.translate(x, y, z);
      pieces.push(piece);
    },
    /** Everything so far, moved into place. */
    take(position: Spot = [0, 0, 0], turn = 0) {
      const merged = mergeGeometries(pieces)!;
      pieces.splice(0).forEach((piece) => piece.dispose());
      merged.rotateY(turn);
      merged.translate(...position);
      return merged;
    },
  };
}
type Smith = ReturnType<typeof smith>;

/** One run of fence from x = 0 to `width`, standing on y = 0. */
export function fence(width: number, height: number) {
  const s = smith();
  s.flatBar([[0, height], [width, height]], 0.022, 0, 4);
  s.flatBar([[0, height - 0.13], [width, height - 0.13]], 0.014, 0, 4);
  s.flatBar([[0, 0.08], [width, 0.08]], 0.02, 0, 4);
  const bars = Math.max(2, Math.round(width / 0.15));
  for (let i = 0; i <= bars; i++) {
    const x = (width * i) / bars,
      end = i === 0 || i === bars;
    s.flatBar([[x, 0], [x, end ? height + 0.08 : height]], end ? 0.026 : 0.011, 0, 4);
    if (end) s.add(new T.SphereGeometry(0.038, 10, 8), x, height + 0.11);
    else if (i % 2) s.add(spearPoint(0.11, 0.055), x, height);
  }
  const bays = Math.max(1, Math.round(width / 0.6));
  for (let i = 0; i < bays; i++) {
    const c = (width * (i + 0.5)) / bays,
      y = height * 0.44,
      r = Math.min(0.11, (height - 0.3) / 4);
    for (const flip of [1, -1]) {
      s.flatBar([[c, 0.08], [c + 0.02 * flip, y - r], ...spiral(c + (r + 0.02) * flip, y, r, flip > 0 ? Math.PI : 0, flip > 0 ? -1 : 1)], 0.01, 0.012);
      s.flatBar([[c, height - 0.13], [c + 0.02 * flip, y + r * 2], ...spiral(c + r * 0.8 * flip, y + r * 1.75, r * 0.7, flip > 0 ? Math.PI : 0, flip > 0 ? 1 : -1)], 0.008, 0.012);
    }
    s.add(new T.BoxGeometry(0.06, 0.035, 0.05), c, y);
  }
  return s.take();
}

/** A gate leaf hinged at x = 0, rising to its highest at x = `width`, where it meets its twin. */
export function gateLeaf(width: number, side: 1 | -1) {
  const s = smith();
  const top = (x: number) => 1.55 + 0.5 * T.MathUtils.smoothstep(x / width, 0, 1);
  const run = (drop: number): XY[] =>
    Array.from({ length: 17 }, (_, i) => [((width * i) / 16) * side, top((width * i) / 16) - drop]);
  s.flatBar(run(0), 0.028, 0, 4);
  s.flatBar(run(0.14), 0.017, 0, 4);
  for (const y of [0.12, 0.46]) s.flatBar([[0, y], [width * side, y]], 0.022, 0, 4);
  for (const x of [0.02, width - 0.03]) s.flatBar([[x * side, 0.08], [x * side, top(x)]], 0.03, 0, 4);
  for (let i = 1; i < 9; i++) {
    const x = (width * i) / 9;
    if (i % 2) s.flatBar([[x * side, 0.12], [x * side, top(x) + 0.1]], 0.012, 0, 4);
    else s.add(twistedBar(x * side, 0.12, top(x) + 0.1, 0.012).geometry);
    s.add(spearPoint(0.15, 0.07), x * side, top(x) + 0.09);
  }
  const c = width * 0.52;
  for (const flip of [1, -1]) {
    s.flatBar(
      [[c * side, 0.46], [(c - 0.22 * flip) * side, 0.66], ...spiral(c - 0.2 * flip, 1.0, 0.19, flip > 0 ? Math.PI : 0, flip > 0 ? -1 : 1).map(([x, y]): XY => [x * side, y])],
      0.018,
      0.025,
    );
    s.flatBar(
      [[c * side, 0.8], [(c - 0.02 * flip) * side, 1.14], ...spiral(c - 0.11 * flip, 1.3, 0.1, flip > 0 ? 0 : Math.PI, flip > 0 ? 1 : -1).map(([x, y]): XY => [x * side, y])],
      0.014,
      -0.018,
    );
    const piece = leaf(0.16, 0.08);
    piece.rotateZ(0.8 * flip * side);
    s.add(piece, c * side, 0.74, 0.035);
  }
  s.add(new T.BoxGeometry(0.075, 0.16, 0.06), (width - 0.07) * side, 0.95);
  return s.take();
}

/** The handrail beside a flight of steps that climbs towards negative x. */
export function stairRail(from: number, step: { run: number; rise: number; count: number }, z: number) {
  const s = smith();
  const x = (i: number) => from - step.run * (i + 0.5),
    y = (i: number) => step.rise * (i + 1),
    high = 0.72;
  for (let i = 0; i < step.count; i++) {
    s.bar([[x(i), y(i), z], [x(i), y(i) + high, z]], 0.012, 4);
    if (i % 3 === 1)
      s.flatBar(
        [[x(i), y(i) + 0.08], ...spiral(x(i) - 0.085, y(i) + 0.3, 0.085, 0, 1)],
        0.008,
        z,
      );
  }
  const low = x(0),
    top = x(step.count - 1);
  s.bar([[low, y(0) + high, z], [top, y(step.count - 1) + high, z]], 0.028, 4);
  s.bar([[low, y(0) + 0.1, z], [top, y(step.count - 1) + 0.1, z]], 0.014, 4);
  // The curl where a hand first takes hold.
  s.flatBar(
    [[low, y(0) + high], [low + 0.12, y(0) + high - 0.03], ...spiral(low + 0.13, y(0) + high - 0.16, 0.12, Math.PI / 2, -1, 1.5)],
    0.025,
    z,
  );
  s.bar([[low, 0, z], [low, y(0) + high, z]], 0.03, 4);
  return s.take();
}

function chair(s: Smith) {
  const seat = 0.46;
  s.add(new T.TorusGeometry(0.23, 0.014, 6, 28).rotateX(Math.PI / 2), 0, seat);
  for (let k = -3; k <= 3; k++) {
    const x = k * 0.058,
      half = Math.sqrt(Math.max(0, 0.23 ** 2 - x * x));
    s.bar([[x, seat, -half], [x, seat, half]], 0.007, 4);
  }
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ])
    s.bar([[x * 0.15, seat, z * 0.15], [x * 0.14, 0.24, z * 0.14], [x * 0.24, 0, z * 0.24]], 0.013);
  // The back: two uprights, an arch and a pair of curls.
  for (const x of [-1, 1]) s.bar([[x * 0.17, seat, -0.15], [x * 0.19, 0.72, -0.22], [x * 0.16, 0.96, -0.24]], 0.013);
  s.bar([[-0.16, 0.96, -0.24], [0, 1.07, -0.24], [0.16, 0.96, -0.24]], 0.013);
  for (const flip of [1, -1])
    s.flatBar([[0, seat + 0.05], [0.015 * flip, 0.66], ...spiral(0.08 * flip, 0.8, 0.075, flip > 0 ? Math.PI : 0, flip > 0 ? -1 : 1)], 0.009, -0.22);
}

function table(s: Smith) {
  s.add(new T.CylinderGeometry(0.44, 0.44, 0.02, 40), 0, 0.72);
  s.add(new T.TorusGeometry(0.44, 0.022, 6, 44).rotateX(Math.PI / 2), 0, 0.72);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const at = (r: number, y: number): Spot => [Math.cos(a) * r, y, Math.sin(a) * r];
    s.bar([at(0.3, 0.71), at(0.08, 0.52), at(0.05, 0.36), at(0.14, 0.18), at(0.34, 0.03), at(0.42, 0.07), at(0.38, 0.13)], 0.018);
  }
  s.add(new T.TorusGeometry(0.075, 0.016, 6, 20).rotateX(Math.PI / 2), 0, 0.4);
}

/** A table with two chairs, at the origin. */
export function terraceSet() {
  const s = smith();
  table(s);
  const center = s.take();
  chair(s);
  const left = s.take([-0.72, 0, 0.1], Math.PI / 2.2);
  chair(s);
  const right = s.take([0.66, 0, -0.36], -Math.PI / 2.8);
  const merged = mergeGeometries([center, left, right])!;
  [center, left, right].forEach((part) => part.dispose());
  return merged;
}

/** The iron of a garden bench, 1.5 wide, facing +z. Its wooden slats are added separately. */
export function benchFrame() {
  const s = smith();
  for (const x of [-0.75, 0, 0.75]) {
    s.bar([[x, 0, 0.22], [x, 0.24, 0.17], [x, 0.43, 0.2]], 0.018);
    s.bar([[x, 0, -0.24], [x, 0.43, -0.18], [x, 0.66, -0.23], [x, 0.92, -0.3]], 0.018);
    s.bar([[x, 0.43, 0.2], [x, 0.43, -0.18]], 0.016, 4);
    if (x) {
      s.bar([[x, 0.63, -0.22], [x, 0.65, 0.05], [x, 0.63, 0.22], [x, 0.54, 0.25], [x, 0.53, 0.18], [x, 0.58, 0.17]], 0.018);
      s.bar([[x, 0.43, 0.16], [x, 0.63, 0.19]], 0.014);
    }
  }
  s.bar([[-0.75, 0.91, -0.3], [-0.35, 0.99, -0.31], [0, 0.93, -0.3], [0.35, 0.99, -0.31], [0.75, 0.91, -0.3]], 0.018);
  s.bar([[-0.75, 0.56, -0.21], [0.75, 0.56, -0.21]], 0.012, 4);
  for (const c of [-0.375, 0.375])
    for (const flip of [1, -1])
      s.flatBar([[c, 0.56], ...spiral(c + 0.13 * flip, 0.74, 0.12, flip > 0 ? Math.PI : 0, flip > 0 ? -1 : 1)], 0.01, -0.25);
  return s.take();
}

/** A standing wine rack grown like a vine. */
export function wineRack() {
  const s = smith();
  s.bar([[0, 0, 0], [0.05, 0.35, 0], [-0.04, 0.7, 0], [0.03, 1.1, 0]], 0.022);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    s.bar([[0, 0.14, 0], [Math.cos(a) * 0.16, 0.02, Math.sin(a) * 0.16], [Math.cos(a) * 0.24, 0.05, Math.sin(a) * 0.24]], 0.016);
  }
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1,
      y = 0.36 + i * 0.22;
    s.bar([[0, y - 0.08, 0], [side * 0.14, y - 0.02, 0.02], [side * 0.2, y, 0.02]], 0.012);
    s.add(new T.TorusGeometry(0.062, 0.01, 6, 20).rotateY(Math.PI / 2), side * 0.26, y, 0.02);
    const piece = leaf(0.11, 0.07);
    piece.rotateZ(-side * 0.9);
    s.add(piece, side * 0.08, y + 0.02, 0.03);
  }
  s.flatBar([[0.03, 1.1], ...spiral(0.11, 1.18, 0.085, Math.PI, -1)], 0.012);
  return s.take();
}

/** A curled bracket holding up a balcony; hangs below and in front of (0, 0, 0). */
export function bracket(depth: number) {
  const s = smith();
  s.bar([[0, 0, 0], [0, -0.5, 0]], 0.02, 4);
  s.bar([[0, -0.04, 0], [0, -0.04, depth - 0.08]], 0.02, 4);
  s.bar([[0, -0.48, 0.02], [0, -0.33, depth * 0.3], [0, -0.1, depth * 0.55], [0, -0.07, depth * 0.82], [0, -0.17, depth * 0.84], [0, -0.19, depth * 0.72], [0, -0.13, depth * 0.7]], 0.016);
  return s.take();
}

/** A lamp post: square pole and a curl near the top. The lantern sits above. */
export function lampPost(height: number) {
  const s = smith();
  s.bar([[0, 0, 0], [0, height, 0]], 0.035, 4);
  s.add(new T.BoxGeometry(0.2, 0.08, 0.2), 0, 0.04);
  s.add(new T.BoxGeometry(0.16, 0.03, 0.16), 0, height);
  for (const flip of [1, -1])
    s.flatBar([[0, height - 0.55], ...spiral(0.13 * flip, height - 0.2, 0.12, flip > 0 ? Math.PI : 0, flip > 0 ? -1 : 1)], 0.012);
  return s.take();
}
