import * as T from "three";
import { buildIron, createForge, type Forge } from "./forge";
import { createRenderer, environmentMap, loadTexture, releaseRenderer } from "./kit";
import type { GateBuild } from "../catalog";
import type { Placement, PropertyPhoto } from "../property-photo";

export type CameraView = {
  yaw: number;
  pitch: number;
  open: number;
  zoom: number;
  detail: boolean;
};
export type Ambience = "day" | "dusk";
export type StageOptions = {
  ambience?: Ambience;
  measures?: boolean;
  /** Room left around the model; it grows for dimension lines. */
  padding?: number;
  /** The in-between values below are only given while something is moving. */
  /** How far the camera has gone into the close-up, 0 → 1. */
  close?: number;
  /** Strength of the dimension lines, 0 → 1. */
  ink?: number;
  /** Width and height of the model while it grows or shrinks into a new size. */
  stretch?: [number, number];
};

const rad = T.MathUtils.degToRad;

const moods = {
  day: { sky: 0xd9d3c5, stone: "#b4b5ae", sun: "#fff5e6", power: 2.7, rim: 0.5, fill: 0.7, environment: 0.85, ink: "#3c3527" },
  dusk: { sky: 0x171914, stone: "#5a5446", sun: "#ffb566", power: 3.6, rim: 3.2, fill: 0.28, environment: 0.5, ink: "#e6cfa6" },
};

/** The configurator renderer: one WebGL buffer composited into the visible 2D canvas. */
export class Showroom {
  private renderer = createRenderer(true);
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(33, 1, 0.009, 160);
  private sun = new T.DirectionalLight();
  private rim = new T.DirectionalLight("#ffc58a");
  private fill = new T.HemisphereLight("#fff6e6", "#85715b");
  private environment = environmentMap(this.renderer);
  private stone = new T.MeshStandardMaterial({ roughness: 0.88, metalness: 0.015 });
  private shadow = new T.ShadowMaterial({ opacity: 0.32, depthWrite: false });
  private floor = new T.Mesh<T.PlaneGeometry, T.Material>(new T.PlaneGeometry(120, 120), this.stone);
  private fog = new T.Fog(0xffffff, 12, 70);
  private ground?: T.Texture;
  private wall?: T.Texture;
  private gate?: ReturnType<typeof buildIron>;
  private build?: GateBuild;
  private selected?: string;
  private forge?: Forge;
  private opened = 0;
  private stretched: [number, number] = [1, 1];
  private dead = false;
  readonly ready: Promise<void>;

  constructor() {
    this.scene.environment = this.environment.texture;
    // Fog stays on, pushed out of sight over photographs: switching it off
    // would recompile every shader the first time a photo is shown.
    this.scene.fog = this.fog;
    // Shadows only change with the model, so turning the camera stays cheap.
    this.renderer.shadowMap.autoUpdate = false;
    this.sun.position.set(-4.3, 4.6, 4.1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.00015;
    this.sun.shadow.normalBias = 0.003;
    this.sun.shadow.radius = 2;
    this.rim.position.set(4, 2.4, -3.4);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.003;
    this.floor.receiveShadow = true;
    this.scene.add(this.sun, this.sun.target, this.rim, this.fill, this.floor);
    this.ready = loadTexture("/showroom/limestone.webp")
      .then((texture) => {
        if (this.dead) return texture.dispose();
        texture.wrapS = texture.wrapT = T.RepeatWrapping;
        texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        this.wall = texture.clone();
        texture.repeat.set(82, 82);
        this.ground = texture;
        this.stone.map = this.stone.bumpMap = texture;
        this.stone.bumpScale = 0.002;
        this.stone.needsUpdate = true;
      })
      .catch(() => {});
  }

  /** Compiles what will be needed, so the first frames and first changes do not stall. */
  async prepare(build: GateBuild) {
    // First as a fence on a low wall, so the masonry shaders are ready as well.
    this.setDesign({ ...build, sections: build.sections.map((section) => ({ ...section, kind: "fence", lift: 40 })) });
    await this.renderer.compileAsync(this.scene, this.camera);
    // Drawing once also builds what only the shadows use.
    this.renderer.render(this.scene, this.camera);
    // Over a photograph the floor only catches the shadow.
    this.floor.material = this.shadow;
    await this.renderer.compileAsync(this.scene, this.camera);
    this.floor.material = this.stone;
    this.setDesign(build);
  }

  /** Overall width and height of the current model, metres. */
  get size() {
    return this.gate ? { width: this.gate.width, height: this.gate.height } : null;
  }

  setDesign(build: GateBuild, selected?: string) {
    if (this.build === build && this.selected === selected) return;
    if (this.gate) {
      this.scene.remove(this.gate.root);
      this.gate.dispose();
    }
    this.forge ??= createForge(this.wall);
    this.gate = buildIron(build, { forge: this.forge, selected });
    this.build = build;
    this.selected = selected;
    this.opened = 0;
    this.scene.add(this.gate.root);
    const reach = Math.max(3, this.gate.width * 0.68);
    Object.assign(this.sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      far: reach * 5 + 12,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.renderer.shadowMap.needsUpdate = true;
  }

  private surface(photo: boolean, ambience: Ambience) {
    // Photographs are always lit as daylight so the composite stays believable.
    const mood = moods[photo ? "day" : ambience];
    this.sun.color.set(mood.sun);
    this.sun.intensity = mood.power;
    this.rim.intensity = mood.rim;
    this.fill.intensity = mood.fill;
    this.scene.environmentIntensity = mood.environment;
    this.stone.color.set(mood.stone);
    this.floor.material = photo ? this.shadow : this.stone;
    this.renderer.setClearColor(photo ? 0x000000 : mood.sky, photo ? 0 : 1);
    this.fog.color.set(mood.sky);
    this.fog.near = photo ? 1e5 : Math.max(14, (this.gate?.width ?? 4) * 3);
    this.fog.far = photo ? 2e5 : 70;
  }

  private compose(
    w: number,
    h: number,
    view: CameraView,
    photo: boolean,
    placement: Placement,
    options: StageOptions,
  ) {
    const gate = this.gate!;
    if (this.renderer.domElement.width !== w || this.renderer.domElement.height !== h)
      this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.up.set(0, 1, 0);
    this.surface(photo, options.ambience ?? "day");
    gate.open(view.open);
    const [sx, sy] = options.stretch ?? [1, 1];
    gate.root.scale.set(sx, sy, 1);
    if (
      Math.abs(view.open - this.opened) > 0.001 ||
      Math.abs(sx - this.stretched[0]) + Math.abs(sy - this.stretched[1]) > 0.001
    ) {
      this.opened = view.open;
      this.stretched = [sx, sy];
      this.renderer.shadowMap.needsUpdate = true;
    }
    const aspect = w / h,
      tangent = 2 * Math.tan(rad(33) / 2);
    const [min, max] = gate.bounds(view.open).map((x) => x * sx);
    const height = gate.height * sy;
    let distance =
      Math.max((max - min) / (tangent * aspect), (height * 1.12) / tangent) *
      (options.padding ?? (options.measures ? 1.36 : 1.2));
    const target = new T.Vector3((min + max) / 2, height * 0.5, 0);
    let yaw = rad(view.yaw),
      pitch = rad(view.pitch);
    if (photo) {
      distance = (gate.width * sx) / ((tangent * aspect * placement.size) / 100);
      target.set(0, height * 0.46, 0);
    } else {
      const close = options.close ?? (view.detail ? 1 : 0);
      if (close > 0) {
        target.lerp(new T.Vector3(gate.focus.x * sx, gate.focus.y * sy, gate.focus.z), close);
        // Distances blend in proportion, so the approach feels even all the way.
        distance *= Math.pow(0.75 / Math.min(1, aspect) / distance, close);
        yaw += 0.23 * close;
        pitch += 0.045 * close;
      }
      distance /= view.zoom;
    }
    this.camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(target);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
    if (photo) {
      this.camera.rotateZ(-rad(placement.tilt));
      this.camera.updateMatrixWorld();
      const ground = new T.Vector3().project(this.camera);
      this.camera.projectionMatrix.elements[8] += ground.x - (placement.x / 50 - 1);
      this.camera.projectionMatrix.elements[9] += ground.y - (1 - placement.y / 50);
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    }
    this.camera.updateMatrixWorld();
  }

  drawStudio(
    target: HTMLCanvasElement,
    view: CameraView,
    photo: PropertyPhoto | null,
    placement: Placement,
    options: StageOptions = {},
  ) {
    const context = target.getContext("2d");
    if (!context || !this.gate) return;
    const fit = photo ? Math.min(target.width / photo.width, target.height / photo.height) : 1;
    const w = Math.max(1, photo ? Math.round(photo.width * fit) : target.width),
      h = Math.max(1, photo ? Math.round(photo.height * fit) : target.height);
    const x = (target.width - w) / 2,
      y = (target.height - h) / 2;
    this.compose(w, h, view, !!photo, placement, options);
    this.renderer.render(this.scene, this.camera);
    context.resetTransform();
    context.clearRect(0, 0, target.width, target.height);
    if (photo) context.drawImage(photo.source, x, y, w, h);
    context.drawImage(this.renderer.domElement, x, y, w, h);
    if (!photo) this.annotate(context, target, view, options);
  }

  /**
   * Names and dimension lines projected from model space onto the drawing.
   * Where gates and fence stand together, each part is always named.
   */
  private annotate(
    context: CanvasRenderingContext2D,
    target: HTMLCanvasElement,
    view: CameraView,
    options: StageOptions,
  ) {
    const gate = this.gate!,
      sections = this.build!.sections,
      ambience = options.ambience ?? "day";
    const names = sections.map((section) =>
      section.kind === "fence" ? "Ograda" : section.kind === "walk" ? "Pješačka" : "Kolska",
    );
    const mixed = new Set(names).size > 1;
    // Lettering fades away on the way into the close-up, and names make way for measures.
    const shown = Math.max(0, 1 - 2 * (options.close ?? (view.detail ? 1 : 0)));
    const ink = options.ink ?? (options.measures ? 1 : 0);
    if (!shown || (!mixed && ink < 0.01)) return;
    const [sx, sy] = options.stretch ?? [1, 1];
    // An offscreen canvas has no layout size; saved pictures are drawn at 2×.
    const scale = target.clientWidth ? target.width / target.clientWidth : 2;
    const screen = (x: number, y: number) => {
      const p = new T.Vector3(x * sx, y * sy, 0.07).project(this.camera);
      return [((p.x + 1) / 2) * target.width, ((1 - p.y) / 2) * target.height] as const;
    };
    const half = gate.width / 2;
    context.save();
    context.strokeStyle = context.fillStyle = moods[ambience].ink;
    context.lineWidth = scale;
    context.font = `700 ${12 * scale}px ${getComputedStyle(document.body).fontFamily}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    const tag = (x: number, y: number, label: string) => {
      const width = context.measureText(label).width + 16 * scale;
      context.save();
      context.fillStyle = ambience === "day" ? "#f5f2eb" : "#232620";
      context.fillRect(x - width / 2, y - 11 * scale, width, 22 * scale);
      context.restore();
      context.fillText(label, x, y);
    };
    if (mixed && ink < 0.99) {
      context.globalAlpha = shown * (1 - ink);
      // Neighbouring fields of the same kind share one name. A name that would
      // cover its neighbour drops to a second line, so every part stays named.
      let from = -half,
        end = -half;
      const taken = [-Infinity, -Infinity];
      sections.forEach((section, i) => {
        end += section.width / 100;
        if (names[i] === names[i + 1]) return;
        const a = screen(from, -0.2),
          b = screen(end, -0.2);
        const x = (a[0] + b[0]) / 2,
          reach = context.measureText(names[i]).width / 2 + 10 * scale;
        const row = x - reach > taken[0] ? 0 : 1;
        taken[row] = x + reach;
        tag(x, (a[1] + b[1]) / 2 + row * 25 * scale, names[i]);
        from = end;
      });
    }
    if (ink < 0.01) return context.restore();
    context.globalAlpha = shown * ink;
    const rule = (a: readonly [number, number], b: readonly [number, number], label: string) => {
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const nx = -Math.sin(angle) * 5 * scale,
        ny = Math.cos(angle) * 5 * scale;
      context.beginPath();
      context.moveTo(...a);
      context.lineTo(...b);
      for (const [px, py] of [a, b]) {
        context.moveTo(px - nx, py - ny);
        context.lineTo(px + nx, py + ny);
      }
      context.stroke();
      tag((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, label);
    };
    // Each part gets its own width when there are several and room to write them.
    const roomy =
      sections.length > 1 &&
      Math.abs(screen(half, 0)[0] - screen(-half, 0)[0]) / sections.length > 62 * scale;
    if (roomy)
      sections.reduce((x, section, i) => {
        const next = x + section.width / 100;
        const a = screen(x + 0.04, -0.16),
          b = screen(next - 0.04, -0.16);
        const named = `${names[i]} ${section.width}`;
        const fits = mixed && Math.abs(b[0] - a[0]) > context.measureText(named).width + 22 * scale;
        rule(a, b, fits ? named : `${section.width}`);
        return next;
      }, -half);
    const total = `${Math.round(gate.width * 100)} cm`;
    rule(screen(-half, roomy ? -0.48 : -0.16), screen(half, roomy ? -0.48 : -0.16), total);
    // Height from the ground. A fence on a wall is measured in two parts, so that
    // the ironwork reads the same as the height the visitor chose. A set keeps
    // one line: its chosen height already includes the wall.
    const [first] = sections;
    const lift = sections.every((section) => section.kind === "fence") ? first.lift : 0;
    const upright = (from: number, to: number) =>
      rule(screen(-half - 0.2, from / 100), screen(-half - 0.2, to / 100), `${to - from} cm`);
    if (lift) upright(0, lift);
    upright(lift, first.height + first.lift);
    context.restore();
  }

  /** The upright bar under a point of the canvas (0 → 1), if any. */
  pick(u: number, v: number) {
    if (!this.gate) return null;
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), this.camera);
    const plane = new T.Plane(new T.Vector3(0, 0, 1), 0),
      hit = new T.Vector3();
    let found: string | null = null,
      nearest = 0.08;
    for (const bar of this.gate.bars) {
      // Each bar is looked for in its own plane: a sliding leaf stands further back.
      plane.constant = -bar.z;
      if (!ray.ray.intersectPlane(plane, hit)) continue;
      hit.x /= this.gate.root.scale.x;
      hit.y /= this.gate.root.scale.y;
      const gap = Math.abs(bar.x - hit.x);
      if (gap < nearest && hit.y > bar.bottom - 0.05 && hit.y < bar.top + 0.14) {
        nearest = gap;
        found = bar.id;
      }
    }
    return found;
  }

  dispose() {
    this.dead = true;
    this.gate?.dispose();
    this.forge?.dispose();
    this.environment.dispose();
    this.ground?.dispose();
    this.wall?.dispose();
    this.floor.geometry.dispose();
    this.stone.dispose();
    this.shadow.dispose();
    this.sun.shadow.dispose();
    releaseRenderer(this.renderer);
  }
}
