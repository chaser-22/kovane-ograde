// The tour: a model house with every kind of ironwork on it. The camera flies to
// each piece, the visitor can turn the model, and the hour can be changed.
import * as T from "three";
import { disposeMeshes, createRenderer, releaseRenderer } from "../forge/kit";
import { workshopLight } from "../forge/night";
import { surfaces, tiled } from "../forge/textures";
import type { LiveScene, SceneFrame } from "../use-scene";
import type { Category } from "../works";
import { block, createMaterials, cypress, house, houseSize, lantern, olive, pot, type Materials } from "./house";
import { benchFrame, bracket, fence, gateLeaf, lampPost, stairRail, terraceSet, wineRack } from "./ironwork";

export type View = Category | "pregled";
export type Hour = "dan" | "sumrak" | "noc";

const { clamp } = T.MathUtils;

type Pose = { at: [number, number, number]; far: number; turn: number; lift: number };

/** Where the camera stands for each part of the house. */
const poses: Record<View, Pose> = {
  pregled: { at: [0, 0.9, 0.4], far: 17.5, turn: -0.42, lift: 0.42 },
  kapije: { at: [0, 1.15, 4.7], far: 6.6, turn: 0.2, lift: 0.14 },
  ograde: { at: [0.9, 2.05, 0.3], far: 6, turn: -0.42, lift: 0.2 },
  stepenista: { at: [3.7, 1.25, 0.3], far: 5.4, turn: 0.42, lift: 0.3 },
  namjestaj: { at: [-3.7, 0.6, 2], far: 4.9, turn: -0.3, lift: 0.5 },
};

/** The point each marker sits on. */
const anchors: Record<Category, T.Vector3> = {
  kapije: new T.Vector3(0, 2.35, 4.7),
  ograde: new T.Vector3(-0.2, 2.65, 0.55),
  stepenista: new T.Vector3(4.1, 1.95, 0.55),
  namjestaj: new T.Vector3(-3.7, 1.35, 2),
};

const hours = {
  dan: { sun: "#fff0d8", power: 3.4, from: [-6, 11, 7], sky: "#c4d8f5", ground: "#766248", fill: 1.5, glass: 0, lamp: 0, env: 0.75 },
  sumrak: { sun: "#ffae6c", power: 2.6, from: [-10, 4.5, 6], sky: "#8a8fc4", ground: "#4a3222", fill: 1.15, glass: 0.85, lamp: 1, env: 0.7 },
  noc: { sun: "#8ba6dc", power: 0.95, from: [6, 9, 5], sky: "#33456e", ground: "#171009", fill: 0.9, glass: 1.15, lamp: 1.35, env: 0.45 },
} as const;

const stair = { run: 0.2, rise: 0.15, count: 11 };

export class YardScene implements LiveScene {
  private renderer = createRenderer(true);
  readonly canvas = this.renderer.domElement;
  readonly ready: Promise<unknown>;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(32, 1, 0.1, 80);
  private environment = workshopLight(this.renderer);
  private sun = new T.DirectionalLight();
  private sky = new T.HemisphereLight();
  private lamps: { light: T.PointLight; power: number }[] = [];
  private glows: T.SpriteMaterial[] = [];
  private material: Materials | null = null;
  private iron = {} as Record<Category, T.MeshStandardMaterial>;
  private leaves: T.Object3D[] = [];

  private view: View = "pregled";
  private hour: Hour = "sumrak";
  private markers: Partial<Record<Category, HTMLElement>> = {};
  private target = new T.Vector3(...poses.pregled.at);
  private far = poses.pregled.far + 6;
  private turn = poses.pregled.turn - 0.7;
  private lift = poses.pregled.lift + 0.25;
  private offTurn = 0;
  private offLift = 0;
  private speed = 0;
  private held = false;
  private touched = -10;
  private clock = 0;
  private since = 0;
  private open = 0;
  private shown = { glass: hours.sumrak.glass, lamp: hours.sumrak.lamp as number };
  private moved = 9;
  private aspect = 1;
  private width = 1;
  private height = 1;
  private goal = new T.Vector3();
  private color = new T.Color();
  private spot = new T.Vector3();

  constructor(private still: boolean) {
    const renderer = this.renderer;
    renderer.setClearColor(0x000000, 0);
    renderer.shadowMap.autoUpdate = false;
    renderer.toneMappingExposure = 1.05;
    this.scene.environment = this.environment.texture;
    const sun = this.sun;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 34 });
    sun.shadow.bias = -0.0003;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3;
    const rim = new T.DirectionalLight("#7f9fd6", 0.9);
    rim.position.set(6, 4, -5);
    this.scene.add(sun, this.sky, rim);
    this.applyHour(1);
    this.ready = surfaces().then((surface) => this.build(surface));
  }

  private build(surface: Awaited<ReturnType<typeof surfaces>>) {
    const material = createMaterials({
      ...surface,
      grass: tiled(surface.grass, 6, 5),
      paving: tiled(surface.paving, 1, 1),
    });
    this.material = material;
    const scene = this.scene;
    const add = (...items: T.Object3D[]) => scene.add(...items);
    const mesh = (geometry: T.BufferGeometry, skin: T.Material) => {
      const item = new T.Mesh(geometry, skin);
      item.castShadow = item.receiveShadow = true;
      return item;
    };
    for (const id of ["kapije", "ograde", "stepenista", "namjestaj"] as const) {
      this.iron[id] = material.iron.clone();
      this.iron[id].emissive.set("#ff6a1d");
      this.iron[id].emissiveIntensity = 0;
    }
    const forged = (geometry: T.BufferGeometry, id: Category) => mesh(geometry, this.iron[id]);

    // The model's plinth and its ground.
    add(block(13.6, 0.75, 11.8, material.stone, 0, -0.77, 0.1), block(13.9, 0.1, 12.1, material.cap, 0, -0.87, 0.1));
    const lawn = new T.Mesh(new T.PlaneGeometry(13.6, 11.8), material.grass);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(0, -0.012, 0.1);
    lawn.receiveShadow = true;
    add(lawn);
    add(block(3, 0.02, 5.3, material.paving, 0, -0.012, 3.25, 2.6));
    add(block(3.9, 0.03, 3, material.paving, -3.7, -0.012, 2, 2.6));

    const home = house(material);
    home.position.set(0.6, 0, -1.8);
    add(home);

    // Balcony, its brackets and its railing.
    const deck = houseSize.floor + 0.1,
      front = -0.2;
    add(block(3.7, 0.1, 0.8, material.cap, 0.95, deck - 0.1, front + 0.38));
    for (const x of [-0.7, 0.55, 1.8]) {
      const curl = forged(bracket(0.7), "ograde");
      curl.position.set(x, deck - 0.1, front);
      add(curl);
    }
    const railing = forged(fence(3.65, 0.72), "ograde");
    railing.position.set(-0.87, deck, front + 0.74);
    const end = forged(fence(0.72, 0.72), "ograde");
    end.position.set(-0.87, deck, front);
    end.rotation.y = -Math.PI / 2;
    add(railing, end);

    // Stone steps up to the balcony, with their rail.
    const from = 2.8 + stair.run * stair.count;
    for (let i = 0; i < stair.count; i++)
      add(block(stair.run, stair.rise * (i + 1), 0.78, material.stone, from - stair.run * (i + 0.5), 0, front + 0.39));
    add(forged(stairRail(from, stair, front + 0.74), "stepenista"));

    // The street front: wall, fence, pillars and the gate.
    for (const side of [-1, 1]) {
      add(block(0.46, 2, 0.46, material.stone, side * 1.75, 0, 4.7), block(0.6, 0.1, 0.6, material.cap, side * 1.75, 2, 4.7));
      add(block(4.45, 0.45, 0.3, material.stone, side * 4.2, 0, 4.7), block(4.5, 0.07, 0.38, material.cap, side * 4.2, 0.45, 4.7));
      const run = forged(fence(4.3, 0.95), "ograde");
      run.position.set(side < 0 ? -6.35 : 2.05, 0.52, 4.7);
      add(run);
      const lamp = lantern(material);
      lamp.position.set(side * 1.75, 2.1, 4.7);
      add(lamp);
      this.addLamp(lamp, side * 1.75, 2.35, 4.95, 3.2);

      const hinge = new T.Group();
      hinge.position.set(side * 1.5, 0, 4.7);
      hinge.add(forged(gateLeaf(1.49, side < 0 ? 1 : -1), "kapije"));
      this.leaves.push(hinge);
      add(hinge);
    }

    // The terrace.
    const set = forged(terraceSet(), "namjestaj");
    set.position.set(-3.7, 0.02, 2.1);
    add(set);
    const bench = new T.Group();
    bench.add(forged(benchFrame(), "namjestaj"));
    for (const z of [-0.12, 0, 0.12]) bench.add(block(1.54, 0.025, 0.1, material.wood, 0, 0.44, z + 0.02));
    bench.add(block(1.54, 0.09, 0.025, material.wood, 0, 0.66, -0.2));
    bench.position.set(-5.15, 0.02, 1.2);
    bench.rotation.y = Math.PI / 2.3;
    const rack = forged(wineRack(), "namjestaj");
    rack.position.set(-2.45, 0.02, 0.85);
    add(bench, rack);

    const post = mesh(lampPost(1.9), material.iron);
    post.position.set(-2.1, 0, 3.6);
    const top = lantern(material);
    top.position.set(-2.1, 1.92, 3.6);
    add(post, top);
    this.addLamp(top, -2.1, 2.1, 3.6, 3);
    const porch = new T.PointLight("#ffab5c", 0, 4.5, 1.7);
    porch.position.set(0, 1.5, 0.45);
    this.lamps.push({ light: porch, power: 2.4 });
    add(porch);

    for (const [x, z, height, seed] of [
      [-5.7, -3.6, 3.9, 1],
      [-4.6, -4.6, 3, 2],
      [5.6, -4.1, 4.2, 3],
      [6.1, -2.4, 2.8, 4],
    ]) {
      const tree = cypress(material, height, seed);
      tree.position.set(x, 0, z);
      add(tree);
    }
    for (const [x, z, seed, scale] of [
      [6, -0.7, 6, 1.1],
      [-4.9, -1.2, 8, 1],
    ]) {
      const tree = olive(material, seed);
      tree.position.set(x, 0, z);
      tree.scale.setScalar(scale);
      add(tree);
    }
    for (const [x, z] of [
      [-0.95, 0.05],
      [0.95, 0.05],
      [1.85, 3.9],
      [-1.75, 1],
    ]) {
      const clay = pot(material);
      clay.position.set(x, 0, z);
      add(clay);
    }
    this.moved = 9;
  }

  private addLamp(model: T.Object3D, x: number, y: number, z: number, power: number) {
    model.traverse((item) => {
      if (item instanceof T.Sprite) this.glows.push(item.material);
    });
    const light = new T.PointLight("#ffab5c", 0, 5.5, 1.7);
    light.position.set(x, y, z);
    this.lamps.push({ light, power });
    this.scene.add(light);
  }

  setView(view: View) {
    this.view = view;
    this.offTurn = this.offLift = this.speed = 0;
    this.since = this.clock;
  }

  setHour(hour: Hour) {
    this.hour = hour;
    this.moved = 0;
  }

  setMarkers(markers: Partial<Record<Category, HTMLElement>>) {
    this.markers = markers;
  }

  grab() {
    this.held = true;
    this.speed = 0;
  }

  /** The model turns with the hand: `dx` and `dy` in pixels. */
  drag(dx: number, dy: number, dt: number) {
    this.offTurn -= dx * 0.006;
    this.offLift += dy * 0.004;
    this.speed = clamp((-dx * 0.006) / Math.max(dt, 0.008), -3, 3);
    this.touched = this.clock;
  }

  release(still = false) {
    this.held = false;
    if (still) this.speed = 0;
  }

  nudge(turn: number, lift: number) {
    this.offTurn += turn;
    this.offLift += lift;
    this.touched = this.clock;
  }

  /** Eases the lights towards the chosen hour; `k` is how far to go this frame. */
  private applyHour(k: number) {
    const hour = hours[this.hour];
    this.sun.color.lerp(this.color.set(hour.sun), k);
    this.sun.intensity += (hour.power - this.sun.intensity) * k;
    this.spot.set(hour.from[0], hour.from[1], hour.from[2]);
    this.sun.position.lerp(this.spot, k);
    this.sky.color.lerp(this.color.set(hour.sky), k);
    this.sky.groundColor.lerp(this.color.set(hour.ground), k);
    this.sky.intensity += (hour.fill - this.sky.intensity) * k;
    this.scene.environmentIntensity += (hour.env - this.scene.environmentIntensity) * k;
    this.shown.glass += (hour.glass - this.shown.glass) * k;
    this.shown.lamp += (hour.lamp - this.shown.lamp) * k;
    if (this.material) {
      this.material.glass.emissiveIntensity = this.shown.glass;
      this.material.lamp.emissiveIntensity = 0.15 + this.shown.lamp * 2.2;
    }
    for (const { light, power } of this.lamps) light.intensity = this.shown.lamp * power;
    for (const glow of this.glows) glow.opacity = Math.min(1, this.shown.lamp);
  }

  async prepare(width: number, height: number) {
    this.resize(width, height);
    await this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  resize(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    this.width = width;
    this.height = height;
    this.aspect = width / height;
    this.renderer.setSize(width, height, false);
  }

  render({ time, dt }: SceneFrame) {
    this.clock = time;
    if (!this.since) this.since = time;
    const ease = this.still ? 1 : 1 - Math.exp(-dt * 2.8);
    const pose = poses[this.view];

    // A flick keeps the model turning for a moment.
    if (!this.held && !this.still) {
      this.offTurn += this.speed * dt;
      this.speed *= Math.exp(-dt * 3.2);
    }
    this.offTurn = clamp(this.offTurn, -1.35 - pose.turn, 1.35 - pose.turn);
    this.offLift = clamp(this.offLift, 0.06 - pose.lift, 0.95 - pose.lift);

    const idle = this.still || this.held || time - this.touched < 5 ? 0 : 1;
    const sway = Math.sin((time - this.since) * 0.16) * (this.view === "pregled" ? 0.42 : 0.09) * idle;
    // Dragging follows the hand closely; flights between parts are slower.
    const follow = this.still || this.held || Math.abs(this.speed) > 0.05 ? 1 - Math.exp(-dt * 14) : ease;
    this.goal.set(...pose.at);
    this.target.lerp(this.goal, ease);
    this.turn += (pose.turn + this.offTurn + sway - this.turn) * (this.still ? 1 : follow);
    this.lift += (pose.lift + this.offLift - this.lift) * (this.still ? 1 : follow);
    this.far += (pose.far - this.far) * ease;

    const camera = this.camera;
    // A tall screen needs the camera further back to keep the same width in view.
    const reach = this.far * Math.max(1, Math.pow(1.45 / this.aspect, this.view === "pregled" ? 0.8 : 0.74));
    camera.aspect = this.aspect;
    camera.position.set(
      this.target.x + Math.sin(this.turn) * Math.cos(this.lift) * reach,
      this.target.y + Math.sin(this.lift) * reach,
      this.target.z + Math.cos(this.turn) * Math.cos(this.lift) * reach,
    );
    camera.lookAt(this.target);
    camera.updateProjectionMatrix();
    // On wide screens the card is on the left, so the model sits to the right of centre.
    camera.projectionMatrix.elements[8] = this.aspect > 1.3 ? -0.22 : 0;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();

    this.moved += dt;
    if (this.moved < 4) this.applyHour(this.still ? 1 : 1 - Math.exp(-dt * 2.4));
    const want = this.view === "kapije" ? 0.34 : 0.04;
    const step = (want - this.open) * (this.still ? 1 : 1 - Math.exp(-dt * 1.6));
    this.open += step;
    this.leaves.forEach((leaf, i) => (leaf.rotation.y = (i ? -1 : 1) * this.open * 1.45));
    if (this.moved < 4 || Math.abs(step) > 0.0002) this.renderer.shadowMap.needsUpdate = true;

    // The chosen ironwork glows as if fresh from the fire, then settles.
    const since = time - this.since;
    for (const [id, iron] of Object.entries(this.iron))
      iron.emissiveIntensity = id === this.view ? 0.012 + (this.still ? 0 : Math.exp(-since * 2.4) * 0.9) : 0;

    this.renderer.render(this.scene, camera);
    this.placeMarkers();
  }

  private placeMarkers() {
    const scale = this.canvas.clientWidth / 2,
      rise = this.canvas.clientHeight / 2;
    for (const [id, node] of Object.entries(this.markers) as [Category, HTMLElement][]) {
      this.spot.copy(anchors[id]).project(this.camera);
      const inside = Math.abs(this.spot.x) < 0.94 && Math.abs(this.spot.y) < 0.9 && this.spot.z < 1;
      node.style.transform = `translate3d(${((this.spot.x + 1) * scale).toFixed(1)}px, ${((1 - this.spot.y) * rise).toFixed(1)}px, 0)`;
      node.toggleAttribute("data-away", !inside || this.view !== "pregled");
    }
  }

  dispose() {
    disposeMeshes(this.scene);
    this.environment.dispose();
    releaseRenderer(this.renderer);
  }
}
