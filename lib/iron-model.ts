import { paintSurfaces, type Surface } from "./depth-buffer";
import { fencePanels, finishes, type GateDesign, type Panel } from "./catalog";

type Point = [number, number, number];
type Solid = { vertices: Point[]; faces: number[][]; accent: boolean };
type Assembly = { hinge: number; swing: number; sliding?: boolean; solids: Solid[] };

export type IronModel = ReturnType<typeof buildModel>;
export type View = {
  yaw: number;
  pitch: number;
  open?: number;
  advance?: number;
  frame?: { x: number; y: number; scale: number };
};
const radians = Math.PI / 180;

// Profile outlines lie in the XY elevation. Extrusion gives the iron actual depth.
function extrude(outline: number[][], z: number, depth: number, accent = false): Solid {
  const count = outline.length;
  const vertices: Point[] = [];
  for (const plane of [z - depth / 2, z + depth / 2]) {
    for (const [x, y] of outline) vertices.push([x, y, plane]);
  }
  const front = outline.map((_, i) => count + i);
  const back = outline.map((_, i) => count - 1 - i);
  const faces = [back, front];
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    faces.push([i, next, next + count, i + count]);
  }
  return { vertices, faces, accent };
}

function box(x: number, y: number, width: number, height: number, depth: number, z = 0, accent = false) {
  return extrude(
    [
      [x, y],
      [x + width, y],
      [x + width, y + height],
      [x, y + height],
    ],
    z,
    depth,
    accent,
  );
}

function rail(x: number, y: number, endX: number, endY: number, thickness: number, depth: number, z = 0) {
  const length = Math.hypot(endX - x, endY - y);
  const dx = ((-(endY - y) / length) * thickness) / 2;
  const dy = (((endX - x) / length) * thickness) / 2;
  return extrude(
    [
      [x - dx, y - dy],
      [endX - dx, endY - dy],
      [endX + dx, endY + dy],
      [x + dx, y + dy],
    ],
    z,
    depth,
  );
}

function turned(x: number, y: number, rings: number[][], sides: number, accent = false): Solid {
  const vertices: Point[] = [];
  const faces: number[][] = [];
  rings.forEach(([radius, level], row) => {
    for (let i = 0; i < sides; i++) {
      const angle = ((i + 0.5) * 2 * Math.PI) / sides;
      vertices.push([x + radius * Math.cos(angle), y + level, radius * Math.sin(angle)]);
      if (!row) continue;
      const lower = (row - 1) * sides;
      const next = (i + 1) % sides;
      faces.push([lower + i, lower + sides + i, lower + sides + next, lower + next]);
    }
  });
  return { vertices, faces, accent };
}

function panelSolids(panel: Panel, left: number, right: number, height: number, arch: (x: number) => number) {
  const solids: Solid[] = [];
  const width = right - left;
  const bottom = 7;
  const top = (x: number) => height - 12 + arch(x);
  solids.push(
    box(left, bottom, width, 4, 5),
    box(left, bottom, 3.8, top(left) - bottom, 5),
    box(right - 3.8, bottom, 3.8, top(right) - bottom, 5),
  );
  const curved = panel.style === "classic";
  const segments = curved ? 12 : 1;
  for (let i = 0; i < segments; i++) {
    const x = left + (width * i) / segments;
    const next = left + (width * (i + 1)) / segments;
    solids.push(rail(x, top(x), next, top(next), 4, 5));
  }
  if (panel.style === "privacy") {
    const rows = Math.max(5, Math.round(height / 10.2));
    const step = (height - 23) / rows;
    for (let i = 0; i < rows; i++)
      solids.push(box(left + 3.5, 11 + i * step, width - 7, Math.min(step-.3,(panel.members?.[`privacy-${i+1}`]?.thickness ?? (step-1.6)*10)/10), 3, -0.4));
  } else {
    const bars = Math.max(3, Math.round(width / (curved ? 12.7 : 8.9)));
    for (let i = 1; i < bars; i++) {
      const x = left + (width * i) / bars;
      const member = panel.members?.[`${panel.style}-${i}`];
      const breadth = (member?.thickness ?? (curved ? 17 : 26)) / 10;
      if(member?.collar ?? curved) for(const level of [.22,.69]) solids.push(box(x-breadth*.7,height*level,breadth*1.4,3.2,3.6,0,true));
      const profile = member?.profile;
      if (profile === "round" || profile === "hex") {
        solids.push(turned(x, 10, [[breadth / 2, 0], [breadth / 2, top(x) - 10]], profile === "hex" ? 6 : 20));
      } else {
        const depth = profile === "square" ? breadth : profile === "flat" ? breadth / 4 : curved ? 2.4 : 5;
        solids.push(box(x - breadth / 2, 10, breadth, top(x) - 10, depth));
      }
      if (member?.tip ?? curved)
        solids.push(
          turned(
            x,
            top(x),
            [
              [1.3, 0],
              [1.3, 3],
              [2.5, 4],
              [0.08, 10],
            ],
            4,
          ),
        );
    }
    solids.push(box(left, bottom + 10, width, 2.4, 3.5, 1.3));
  }
  if (panel.ornament || panel.ornaments) {
    const repeats = Math.max(1, Math.round(width / 46));
    const radius = Math.min(14, height * 0.11, (width / repeats) * 0.24);
    for (let n = 0; n < repeats; n++) {
      const x = left + (width * (n + 0.5)) / repeats;
      const y = height * 0.5;
      const motif = panel.ornaments?.[n+1] ?? (panel.ornament ? panel.motif ?? "scroll" : "none");
      if(motif === "none") continue;
      if (motif === "diamond") {
        const path = [
          [x, y + radius * 1.5],
          [x + radius, y],
          [x, y - radius * 1.5],
          [x - radius, y],
          [x, y + radius * 1.5],
        ];
        for (let i = 1; i < path.length; i++)
          solids.push(rail(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1], 2.7, 2.7, 4));
      } else {
        for (const sign of [-1, 1]) {
          let lastX = x,
            lastY = y;
          for (let i = 1; i <= 16; i++) {
            const t = i / 16;
            const angle = t * Math.PI * 2.25;
            const r = radius * (1 - 0.86 * t);
            const nextX = x + sign * (radius - r * Math.cos(angle));
            const nextY = y + sign * r * Math.sin(angle);
            solids.push(rail(lastX, lastY, nextX, nextY, 2, 2.4, 4));
            lastX = nextX;
            lastY = nextY;
          }
        }
      }
    }
  }
  return solids;
}

export function buildModel(design: GateDesign) {
  const fence = design.product === "fence";
  const sliding = !fence && design.mechanism === "slide";
  const panels = fence ? fencePanels(design) : [design];
  const width = design.width * panels.length;
  const height = design.height;
  const fixed: Assembly = { hinge: 0, swing: 0, solids: [] };
  const groups = [fixed];
  const half = width / 2;
  for (let i = 0; i <= panels.length; i++) {
    const x = -half + design.width * i;
    const h = height - 5;
    fixed.solids.push(box(x - 4.5, 0, 9, h, 9), box(x - 6, 1, 12, 4, 12), box(x - 5.8, h, 11.6, 3, 11.6));
    if (design.cap === "sphere") {
      const rings = Array.from({ length: 9 }, (_, j) => [
        Math.max(0.05, 6 * Math.sin((j * Math.PI) / 8)),
        3 + 6 * (1 - Math.cos((j * Math.PI) / 8)),
      ]);
      fixed.solids.push(turned(x, h, rings, 12, true));
    } else if (design.cap !== "flat") {
      fixed.solids.push(
        turned(
          x,
          h + 3,
          [
            [8, 0],
            [0.05, 7],
          ],
          4,
          true,
        ),
      );
    }
  }
  panels.forEach((panel, index) => {
    const start = -half + design.width * index + 6;
    const end = start + design.width - 12;
    const arch = (x: number) =>
      panel.style === "classic"
        ? -height * 0.18 * (1 - Math.sin((Math.PI * (x - start)) / (end - start)))
        : 0;
    if (fence || sliding) {
      groups.push({ hinge: 0, swing: 0, sliding, solids: panelSolids(panel, start, end, height, arch) });
    } else {
      const left = panelSolids(panel, start, -1, height, arch);
      const right = panelSolids(panel, 1, end, height, arch);
      for (const level of [0.19, 0.68]) {
        left.push(box(start - 2, height * level, 5, 9, 6, 2));
        right.push(box(end - 3, height * level, 5, 9, 6, 2));
      }
      right.push(box(4, height * 0.48, 3, 12, 3, 4, true), box(4, height * 0.53, 10, 2, 4, 6, true));
      groups.push({ hinge: start, swing: 1, solids: left }, { hinge: end, swing: -1, solids: right });
    }
  });
  const finish = finishes.find((item) => item.id === design.finish) ?? finishes[0];
  return { width: width + 12, height: height + 10, groups, color: finish.color };
}

// The same perspective projection supplies the entrance, rotatable model and PNG composition.
export function projectModel(model: IronModel, view: View, width: number, height: number) {
  const yaw = view.yaw * radians,
    pitch = view.pitch * radians;
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const distance = Math.max(model.width, model.height) * 2.15;
  const focal = distance * Math.min(width / model.width, height / model.height) * 0.88;
  const camera = distance * (1 - 1.05 * (view.advance ?? 0));
  const frame = view.frame ?? { x: 0.5, y: 0.5, scale: 1 };
  const surfaces: Surface[] = [];
  const halfVector = [-0.52 + sy * cp, 0.74 + sp, 0.42 + cy * cp];
  const halfLength = Math.hypot(...halfVector);
  const rgb = [1, 3, 5].map((i) => parseInt(model.color.slice(i, i + 2), 16));
  for (const group of model.groups) {
    const angle = (view.open ?? 0) * group.swing * Math.PI * 0.48;
    const ca = Math.cos(angle),
      sa = Math.sin(angle);
    const slide = group.sliding ? (view.open ?? 0) * model.width * 0.9 : 0;
    for (const solid of group.solids) {
      const coords = solid.vertices.map(([x, y, z]) => {
        const local = x - group.hinge;
        const wx = group.hinge + local * ca + z * sa + slide;
        const wz = -local * sa + z * ca;
        const wy = y - model.height * 0.5;
        const vx = wx * cy - wz * sy,
          vz = wx * sy + wz * cy;
        const vy = wy * cp - vz * sp,
          depth = camera - (wy * sp + vz * cp);
        return {
          x: width * frame.x + (vx * focal * frame.scale) / depth,
          y: height * frame.y - (vy * focal * frame.scale) / depth,
          depth,
          wx,
          wy,
          wz,
        };
      });
      for (const face of solid.faces) {
        const a = coords[face[0]],
          b = coords[face[1]],
          c = coords[face[2]];
        if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) >= 0) continue;
        const corners = face.map((i) => coords[i]);
        if (corners.some((v) => v.depth < 1)) continue;
        const ux = b.wx - a.wx,
          uy = b.wy - a.wy,
          uz = b.wz - a.wz;
        const vx = c.wx - a.wx,
          vy = c.wy - a.wy,
          vz = c.wz - a.wz;
        const nx = uy * vz - uz * vy,
          ny = uz * vx - ux * vz,
          nz = ux * vy - uy * vx;
        const normalLength = Math.hypot(nx, ny, nz) || 1;
        const light = (-0.52 * nx + 0.74 * ny + 0.42 * nz) / normalLength;
        const gloss =
          Math.max(
            0,
            (nx * halfVector[0] + ny * halfVector[1] + nz * halfVector[2]) / (normalLength * halfLength),
          ) ** 16;
        const base = solid.accent ? [134, 108, 72] : rgb;
        const color = base.map((v) =>
          Math.min(
            255,
            Math.round(v * (0.67 + 0.55 * Math.max(0, light)) + 32 * Math.max(0, light) ** 3 + 48 * gloss),
          ),
        );
        surfaces.push({ points: corners.map((v) => ({ x: v.x, y: v.y, inverseDepth: 1 / v.depth })), color });
      }
    }
  }
  return surfaces;
}

export function paintModel(
  context: CanvasRenderingContext2D,
  model: IronModel,
  view: View,
  width: number,
  height: number,
) {
  paintSurfaces(context, projectModel(model, view, width, height), width, height);
}

// Intersect the viewing ray with the fence plane to select even the empty
// space between adjacent pickets. Camera angles match the Studio projection.
export function pickPanel(
  model: IronModel,
  count: number,
  view: View,
  width: number,
  height: number,
  x: number,
  y: number,
) {
  const yaw = view.yaw * radians,
    pitch = view.pitch * radians;
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const distance = Math.max(model.width, model.height) * 2.15;
  const focal = distance * Math.min(width / model.width, height / model.height) * 0.88;
  const u = (x - width / 2) / focal,
    v = (height / 2 - y) / focal;
  const dz = -cp * cy - u * sy - v * sp * cy;
  if (Math.abs(dz) < 0.001) return null;
  const t = (-distance * cp * cy) / dz;
  const hitX = distance * cp * sy + t * (-cp * sy + u * cy - v * sp * sy);
  const hitY = model.height / 2 + distance * sp + t * (-sp + v * cp);
  const fraction = hitX / (model.width - 12) + 0.5;
  if (t <= 0 || fraction < 0 || fraction >= 1 || hitY < 0 || hitY > model.height) return null;
  return Math.floor(fraction * count);
}
