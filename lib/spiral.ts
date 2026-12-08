// One forged scroll as an SVG path, computed from the same spiral the 3D kit uses.
// It starts at (cx, cy) and curls to the side given by mirror, up or down by flip.
export function spiral(cx: number, cy: number, size: number, mirror: number, flip: number) {
  return Array.from({ length: 49 }, (_, i) => {
    const t = i / 48,
      angle = t * Math.PI * 2.35,
      radius = size * (1 - 0.89 * t);
    const x = cx + mirror * (size - radius * Math.cos(angle)),
      y = cy - flip * radius * Math.sin(angle);
    return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("");
}
