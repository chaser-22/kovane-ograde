// The smith's shapes: bars along a line, twisted square stock, curls, spear
// points and leaves. Both the opening gate and the model house are made of them.
import * as T from "three";

export type XY = [number, number];

export function spiral(cx: number, cy: number, radius: number, from: number, turn: 1 | -1, turns = 1.45): XY[] {
  return Array.from({ length: 34 }, (_, i) => {
    const t = i / 33,
      angle = from + turn * turns * Math.PI * 2 * t,
      r = radius * (1 - 0.74 * t);
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  });
}

export function curveThrough(places: T.Vector3[], closed = false): T.Curve<T.Vector3> {
  return places.length === 2
    ? new T.LineCurve3(places[0], places[1])
    : new T.CatmullRomCurve3(places, closed, "centripetal");
}

/** Texture coordinates in metres, so every bar shows hammer marks of one size. */
function scaleUv(geometry: T.BufferGeometry, x: number, y: number) {
  const uv = geometry.getAttribute("uv") as T.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * x, uv.getY(i) * y);
}

/**
 * A bar following a curve. Returns the geometry and, for each vertex, how far
 * along the bar it lies.
 */
export function barAlong(curve: T.Curve<T.Vector3>, radius: number, sides = 8, closed = false, fineness = 42) {
  const length = curve.getLength();
  const segments = Math.round(T.MathUtils.clamp(length * fineness, curve instanceof T.LineCurve3 ? 1 : 6, 200));
  const source = new T.TubeGeometry(curve, segments, radius, sides, closed);
  // Four sides read as square stock with crisp edges; more read as round.
  const geometry = source.toNonIndexed();
  source.dispose();
  if (sides <= 4) geometry.computeVertexNormals();
  const uv = geometry.getAttribute("uv");
  const along = Float32Array.from({ length: uv.count }, (_, i) => uv.getX(i));
  scaleUv(geometry, length * 4, radius * Math.PI * 8);
  return { geometry, along };
}

/** Upright square bar with a twisted section in the middle. */
export function twistedBar(x: number, from: number, to: number, half: number, z = 0, turns = 2) {
  const steps = 90,
    positions: number[] = [],
    uvs: number[] = [],
    along: number[] = [];
  const corner = (i: number, k: number) => {
    const t = i / steps,
      angle = Math.PI / 4 + (k * Math.PI) / 2 + T.MathUtils.smoothstep(t, 0.26, 0.68) * turns * Math.PI * 2,
      r = half * Math.SQRT2;
    return [x + Math.cos(angle) * r, from + (to - from) * t, z + Math.sin(angle) * r];
  };
  const put = (i: number, k: number, side: number) => {
    positions.push(...corner(i, k));
    uvs.push((i / steps) * (to - from) * 4, side);
    along.push(i / steps);
  };
  for (let i = 0; i < steps; i++)
    for (let k = 0; k < 4; k++) {
      put(i, k, 0);
      put(i + 1, k, 0);
      put(i, k + 1, 0.3);
      put(i, k + 1, 0.3);
      put(i + 1, k, 0);
      put(i + 1, k + 1, 0.3);
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return { geometry, along: Float32Array.from(along) };
}

/** A flat four-edged spear point, base at y = 0. */
export function spearPoint(height: number, width: number) {
  const profile = [
    [0.2, 0],
    [0.3, 0.1],
    [0.18, 0.17],
    [1, 0.42],
    [0.62, 0.62],
    [0, 1],
  ].map(([r, y]) => new T.Vector2((r * width) / 2, y * height));
  const source = new T.LatheGeometry(profile, 4);
  source.scale(1, 1, 0.45);
  const geometry = source.toNonIndexed();
  source.dispose();
  geometry.computeVertexNormals();
  scaleUv(geometry, 0.4, height * 4);
  return geometry;
}

/** A hammered leaf, curling forward at the tip, base at the origin, pointing up. */
export function leaf(length: number, width: number) {
  const shape = new T.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.55, length * 0.12, width * 0.2, length * 0.3, width * 0.5, length * 0.46);
  shape.bezierCurveTo(width * 0.22, length * 0.52, width * 0.42, length * 0.7, width * 0.06, length);
  shape.bezierCurveTo(-width * 0.42, length * 0.72, -width * 0.2, length * 0.52, -width * 0.5, length * 0.44);
  shape.bezierCurveTo(-width * 0.18, length * 0.3, -width * 0.55, length * 0.12, 0, 0);
  const source = new T.ExtrudeGeometry(shape, {
    depth: 0.006,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 1,
    curveSegments: 10,
  });
  const position = source.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      t = position.getY(i) / length;
    // Raised midrib and a tip that leans out.
    position.setZ(i, position.getZ(i) + t * t * length * 0.28 - (Math.abs(x) / width) * 0.028);
  }
  source.computeVertexNormals();
  scaleUv(source, 4, 4);
  return source;
}

/** Any solid, ready to be merged with the bars. */
export function flat(source: T.BufferGeometry) {
  const geometry = source.index ? source.toNonIndexed() : source;
  if (geometry !== source) source.dispose();
  return geometry;
}
