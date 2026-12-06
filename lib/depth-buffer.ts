export type ScreenVertex = { x: number; y: number; inverseDepth: number };

export type Surface = { points: ScreenVertex[]; color: number[] };

type Buffer = {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  image: ImageData;
  depth: Float32Array;
};

const buffers = new WeakMap<CanvasRenderingContext2D, Buffer>();

// Long rails cross many short ornaments. Resolve which metal surface is visible
// at each sample using reciprocal camera depth, including when the leaves turn.
function triangle(buffer: Buffer, a: ScreenVertex, b: ScreenVertex, c: ScreenVertex, color: number[]) {
  const { width, height, data } = buffer.image;
  const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
  const right = Math.min(width - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
  const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
  const bottom = Math.min(height - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
  if (left > right || top > bottom) return;

  const abX = b.x - a.x,
    abY = b.y - a.y;
  const acX = c.x - a.x,
    acY = c.y - a.y;
  const area = abX * acY - abY * acX;
  if (Math.abs(area) < 0.001) return;
  const du = acY / area,
    dv = -abY / area;
  const deltaB = b.inverseDepth - a.inverseDepth;
  const deltaC = c.inverseDepth - a.inverseDepth;
  for (let y = top; y <= bottom; y++) {
    let u = ((left + 0.5 - a.x) * acY - (y + 0.5 - a.y) * acX) / area;
    let v = (abX * (y + 0.5 - a.y) - abY * (left + 0.5 - a.x)) / area;
    let pixel = y * width + left;
    for (let x = left; x <= right; x++, pixel++, u += du, v += dv) {
      if (u < 0 || v < 0 || u + v > 1) continue;
      const inverseDepth = a.inverseDepth + u * deltaB + v * deltaC;
      if (inverseDepth < buffer.depth[pixel]) continue;
      buffer.depth[pixel] = inverseDepth;
      const offset = pixel * 4;
      data[offset] = color[0];
      data[offset + 1] = color[1];
      data[offset + 2] = color[2];
      data[offset + 3] = 255;
    }
  }
}

export function paintSurfaces(
  target: CanvasRenderingContext2D,
  surfaces: Surface[],
  width: number,
  height: number,
) {
  const transform = target.getTransform();
  const scale = Math.min(Math.hypot(transform.a, transform.b) * 1.5, 1800 / width, 1300 / height);
  const w = Math.max(1, Math.ceil(width * scale)),
    h = Math.max(1, Math.ceil(height * scale));
  let buffer = buffers.get(target);
  if (!buffer || buffer.canvas.width !== w || buffer.canvas.height !== h) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    buffer = { canvas, context, image: context.createImageData(w, h), depth: new Float32Array(w * h) };
    buffers.set(target, buffer);
  } else {
    buffer.image.data.fill(0);
    buffer.depth.fill(0);
  }
  for (const { points, color } of surfaces) {
    const scaled = points.map((p) => ({
      x: (p.x * w) / width,
      y: (p.y * h) / height,
      inverseDepth: p.inverseDepth,
    }));
    for (let i = 2; i < scaled.length; i++) triangle(buffer, scaled[0], scaled[i - 1], scaled[i], color);
  }
  buffer.context.putImageData(buffer.image, 0, 0);
  target.drawImage(buffer.canvas, 0, 0, width, height);
}
