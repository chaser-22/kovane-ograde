import * as T from "three";
import { buildIron, studyPart, type Part } from "./forge";
import { createRenderer, environmentMap, loadTexture, releaseRenderer } from "./kit";
import type { GateDesign } from "../catalog";
import type { Placement, PropertyPhoto } from "../property-photo";

export type CameraView = {
  yaw: number;
  pitch: number;
  open?: number;
  zoom?: number;
  detail?: boolean;
};
export type Ambience = "day" | "dusk";
export type StageOptions = { ambience?: Ambience; measures?: boolean };

const rad = T.MathUtils.degToRad;

const moods = {
  day: { sky: 0xd9d3c5, stone: "#b4b5ae", sun: "#fff5e6", power: 2.7, rim: 0.5, fill: 0.7, environment: 0.85, ink: "#3c3527" },
  dusk: { sky: 0x171914, stone: "#5a5446", sun: "#ffb566", power: 3.6, rim: 3.2, fill: 0.28, environment: 0.5, ink: "#e6cfa6" },
};

/** The configurator renderer: one WebGL buffer composited into the visible 2D canvas. */
export class Showroom {
  readonly renderer = createRenderer(true);
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(33, 1, 0.009, 120);
  private sun = new T.DirectionalLight();
  private rim = new T.DirectionalLight("#ffc58a");
  private fill = new T.HemisphereLight("#fff6e6", "#85715b");
  private environment = environmentMap(this.renderer);
  private stone = new T.MeshStandardMaterial({ roughness: 0.88, metalness: 0.015 });
  private shadow = new T.ShadowMaterial({ opacity: 0.32, depthWrite: false });
  private floor = new T.Mesh<T.PlaneGeometry, T.Material>(new T.PlaneGeometry(90, 90), this.stone);
  private texture?: T.Texture;
  private gate?: ReturnType<typeof buildIron>;
  private design?: GateDesign;
  private study?: ReturnType<typeof studyPart>;
  private dead = false;
  readonly ready: Promise<void>;

  constructor() {
    this.scene.environment = this.environment.texture;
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
        texture.repeat.set(62, 62);
        texture.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        this.texture = texture;
        this.stone.map = this.stone.bumpMap = texture;
        this.stone.bumpScale = 0.002;
        this.stone.needsUpdate = true;
      })
      .catch(() => {});
  }

  setDesign(design: GateDesign) {
    if (this.design === design) return;
    if (this.gate) {
      this.scene.remove(this.gate.root);
      this.gate.dispose();
    }
    this.gate = buildIron(design);
    this.design = design;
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
  }

  private size(w: number, h: number) {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (this.renderer.domElement.width !== w || this.renderer.domElement.height !== h)
      this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = 33;
    this.camera.clearViewOffset();
    this.camera.up.set(0, 1, 0);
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
    this.scene.fog = photo ? null : new T.Fog(mood.sky, Math.max(12, (this.gate?.width ?? 4) * 3), 55);
  }

  private compose(
    w: number,
    h: number,
    view: CameraView,
    photo: boolean,
    placement: Placement | undefined,
    options: StageOptions,
  ) {
    const gate = this.gate!;
    this.size(w, h);
    this.surface(photo, options.ambience ?? "day");
    gate.open(view.open ?? 0);
    const aspect = w / h,
      fov = rad(33),
      openSlide = this.design?.mechanism === "slide" && this.design.product !== "fence" ? (view.open ?? 0) : 0;
    const span = gate.width * (1 + 0.96 * openSlide);
    let distance =
      Math.max(span / (2 * Math.tan(fov / 2) * aspect), (gate.height * 1.12) / (2 * Math.tan(fov / 2))) *
      (options.measures ? 1.36 : 1.24);
    let target = new T.Vector3((span - gate.width) / 2, gate.height * 0.5, 0);
    let yaw = rad(view.yaw),
      pitch = rad(view.pitch);
    if (photo && placement) {
      distance = gate.width / ((2 * Math.tan(fov / 2) * aspect * placement.size) / 100);
      target = new T.Vector3(0, gate.height * 0.46, 0);
    } else if (view.detail) {
      const isGate = this.design?.product !== "fence" && this.design?.mechanism !== "slide";
      target = new T.Vector3(isGate ? 0.105 : -gate.width / 2, isGate ? gate.height * 0.51 : gate.height, 0.035);
      distance = 0.69 / Math.min(1, aspect);
      yaw += 0.23;
      pitch += 0.045;
      if (isGate && openSlide === 0 && (view.open ?? 0) > 0) {
        const pivot = gate.width / 2 - 0.065;
        target
          .sub(new T.Vector3(pivot, 0, 0))
          .applyAxisAngle(new T.Vector3(0, 1, 0), -(view.open ?? 0) * Math.PI * 0.49)
          .add(new T.Vector3(pivot, 0, 0));
      }
    }
    if (!photo) distance /= view.zoom ?? 1;
    this.camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(target);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
    if (photo && placement) {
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
    const ctx = target.getContext("2d");
    if (!ctx || !this.gate) return;
    const fit = photo ? Math.min(target.width / photo.width, target.height / photo.height) : 1;
    const w = photo ? Math.round(photo.width * fit) : target.width,
      h = photo ? Math.round(photo.height * fit) : target.height;
    const x = (target.width - w) / 2,
      y = (target.height - h) / 2;
    this.compose(w, h, view, !!photo, placement, options);
    this.renderer.render(this.scene, this.camera);
    ctx.resetTransform();
    ctx.clearRect(0, 0, target.width, target.height);
    if (photo) ctx.drawImage(photo.source, x, y, w, h);
    ctx.drawImage(this.renderer.domElement, x, y, w, h);
    if (!photo && options.measures && !view.detail) this.measure(ctx, target, options.ambience ?? "day");
  }

  /** Dimension lines projected from model space onto the finished drawing. */
  private measure(ctx: CanvasRenderingContext2D, target: HTMLCanvasElement, ambience: Ambience) {
    const gate = this.gate!,
      design = this.design!;
    const scale = target.width / Math.max(1, target.clientWidth);
    const screen = (x: number, y: number) => {
      const p = new T.Vector3(x, y, 0.07).project(this.camera);
      return [((p.x + 1) / 2) * target.width, ((1 - p.y) / 2) * target.height] as const;
    };
    const half = gate.width / 2;
    const sections = design.product === "fence" ? gate.sections.length : 1;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle = moods[ambience].ink;
    ctx.lineWidth = scale;
    ctx.font = `700 ${12 * scale}px "Manrope Variable", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const rule = (a: readonly [number, number], b: readonly [number, number], label: string) => {
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const nx = -Math.sin(angle) * 5 * scale,
        ny = Math.cos(angle) * 5 * scale;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      for (const [px, py] of [a, b]) {
        ctx.moveTo(px - nx, py - ny);
        ctx.lineTo(px + nx, py + ny);
      }
      ctx.stroke();
      const mx = (a[0] + b[0]) / 2,
        my = (a[1] + b[1]) / 2,
        width = ctx.measureText(label).width + 16 * scale;
      ctx.save();
      ctx.fillStyle = ambience === "day" ? "#f5f2eb" : "#232620";
      ctx.fillRect(mx - width / 2, my - 11 * scale, width, 22 * scale);
      ctx.restore();
      ctx.fillText(label, mx, my);
    };
    rule(screen(-half, -0.16), screen(half, -0.16), `${design.width * sections} cm`);
    rule(screen(-half - 0.2, 0), screen(-half - 0.2, gate.height), `${design.height} cm`);
    ctx.restore();
  }

  pick(u: number, v: number) {
    if (!this.gate || this.design?.product !== "fence") return null;
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), this.camera);
    const hit = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), 0), new T.Vector3());
    if (!hit || hit.y < 0 || hit.y > this.gate.height) return null;
    const i = Math.floor((hit.x / this.gate.width + 0.5) * this.gate.sections.length);
    return i >= 0 && i < this.gate.sections.length ? i : null;
  }

  /** Renders one catalogue part; used to regenerate the thumbnails in public/showroom. */
  renderPart(kind: Part) {
    if (this.gate) this.gate.root.visible = false;
    if (this.study) {
      this.scene.remove(this.study.root);
      this.study.dispose();
    }
    this.study = studyPart(kind);
    this.scene.add(this.study.root);
    const box = new T.Box3().setFromObject(this.study.root);
    const center = box.getCenter(new T.Vector3()),
      size = box.getSize(new T.Vector3());
    this.size(224, 176);
    this.surface(true, "day");
    this.floor.visible = false;
    this.camera.position
      .copy(center)
      .add(new T.Vector3(0.36, 0.2, 1).normalize().multiplyScalar(Math.max(size.y, size.x / 1.27) * 2.22));
    this.camera.lookAt(center);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.dead = true;
    this.gate?.dispose();
    this.study?.dispose();
    this.environment.dispose();
    this.texture?.dispose();
    this.floor.geometry.dispose();
    this.stone.dispose();
    this.shadow.dispose();
    this.sun.shadow.dispose();
    releaseRenderer(this.renderer);
  }
}
