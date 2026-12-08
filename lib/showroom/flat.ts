import * as T from "three";
import type { buildIron } from "./forge";

/** A front elevation drawn on a 2D canvas, for devices without WebGL. */
export function paintElevation(
  context: CanvasRenderingContext2D,
  gate: ReturnType<typeof buildIron>,
  /** `ground` sets where the posts stand; without it the drawing is centred. */
  box: { x: number; y: number; width: number; height: number; ground?: number },
) {
  const [min, max] = gate.bounds(0);
  const scale = Math.min(box.width / (max - min + 0.2), box.height / (gate.height + 0.25));
  const left = box.x + box.width / 2 - ((min + max) / 2) * scale,
    ground = box.ground ?? box.y + box.height / 2 + (gate.height / 2) * scale;
  const faces: { depth: number; fill: string; points: number[] }[] = [];
  const instance = new T.Matrix4(),
    matrix = new T.Matrix4(),
    a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    normal = new T.Vector3(),
    edge = new T.Vector3(),
    color = new T.Color();
  gate.root.updateMatrixWorld(true);
  gate.root.traverse((item) => {
    if (!(item instanceof T.Mesh)) return;
    const position = item.geometry.attributes.position,
      index = item.geometry.index;
    const count = index ? index.count : position.count;
    const base = (item.material as T.MeshStandardMaterial).color;
    const copies = item instanceof T.InstancedMesh ? item.count : 1;
    for (let copy = 0; copy < copies; copy++) {
      matrix.copy(item.matrixWorld);
      if (item instanceof T.InstancedMesh) {
        item.getMatrixAt(copy, instance);
        matrix.multiply(instance);
      }
      for (let i = 0; i < count; i += 3) {
        [a, b, c].forEach((point, k) =>
          point.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(matrix),
        );
        normal.subVectors(c, b).cross(edge.subVectors(a, b)).normalize();
        if (normal.z < 0.15) continue;
        color.copy(base).multiplyScalar(0.7 + 0.45 * normal.z + 0.35 * Math.max(0, normal.y));
        faces.push({
          depth: a.z + b.z + c.z,
          fill: color.getStyle(),
          points: [a, b, c].flatMap((point) => [left + point.x * scale, ground - point.y * scale]),
        });
      }
    }
  });
  faces.sort((first, second) => first.depth - second.depth);
  context.lineWidth = 0.6;
  for (const { fill, points } of faces) {
    context.fillStyle = context.strokeStyle = fill;
    context.beginPath();
    context.moveTo(points[0], points[1]);
    context.lineTo(points[2], points[3]);
    context.lineTo(points[4], points[5]);
    context.closePath();
    context.fill();
    context.stroke();
  }
}
