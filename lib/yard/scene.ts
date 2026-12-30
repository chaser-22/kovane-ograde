// The tour: a white model of a house with every kind of ironwork on it. The
// camera moves to the chosen kind, which takes on the ember colour, and the
// visitor can turn the model.
import * as T from "three";
import { createRenderer, daylight, disposeMeshes, releaseRenderer, studioEnvironment } from "../forge/kit";
import type { LiveScene, SceneFrame } from "../use-scene";
import type { Category } from "../works";
import { block, createMaterials, cypress, house, houseSize, lantern, pot, tree } from "./house";
import { benchFrame, bracket, fence, gateLeaf, lampPost, stairRail, terraceSet, wineRack } from "./ironwork";

export type View = Category | "pregled";

const { clamp } = T.MathUtils;

type Pose = { at: [number, number, number]; far: number; turn: number; lift: number };

/** Where the camera stands for each part of the house. */
const poses: Record<View, Pose> = {
  pregled: { at: [0, 0.6, 0.4], far: 23, turn: -0.56, lift: 0.5 },
  kapije: { at: [0, 1.1, 4.7], far: 8, turn: 0.2, lift: 0.18 },
  ograde: { at: [0.6, 1.9, 0.6], far: 8.4, turn: -0.42, lift: 0.24 },
  stepenista: { at: [3.6, 1.2, 0.3], far: 7, turn: 0.46, lift: 0.34 },
  namjestaj: { at: [-3.7, 0.6, 1.9], far: 6.2, turn: -0.3, lift: 0.56 },
};

const black = new T.Color("#222326");
const ember = new T.Color("#c2501a");
const stair = { run: 0.2, rise: 0.15, count: 11 };

export class YardScene implements LiveScene {
  private renderer = createRenderer();
  readonly canvas = this.renderer.domElement;
  readonly ready = Promise.resolve();
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(30, 1, 0.5, 90);
  private environment = studioEnvironment(this.renderer);
  private iron = {} as Record<Category, T.MeshStandardMaterial>;
  private leaves: T.Object3D[] = [];

  private view: View = "pregled";
  private target = new T.Vector3(...poses.pregled.at);
  private far = poses.pregled.far + 5;
  private turn = poses.pregled.turn - 0.8;
  private lift = poses.pregled.lift + 0.25;
  private offTurn = 0;
  private offLift = 0;
  private speed = 0;
  private held = false;
  private open = 0;
  private aspect = 1;
  private state = "";
  private goal = new T.Vector3();

  constructor(private still: boolean) {
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 0.3;
    daylight(this.scene, 11);
    this.renderer.toneMappingExposure = 0.88;
    this.build();
  }

  private build() {
    const material = createMaterials();
    const scene = this.scene;
    const add = (...items: T.Object3D[]) => scene.add(...items);
    for (const id of ["kapije", "ograde", "stepenista", "namjestaj"] as const) this.iron[id] = material.iron.clone();
    const forged = (geometry: T.BufferGeometry, id: Category) => {
      const mesh = new T.Mesh(geometry, this.iron[id]);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    };

    // The model's base, floating over its own shadow.
    add(block(13.6, 0.34, 11.8, material.ground, 0, -0.355, 0.1), block(13.6, 0.22, 11.8, material.base, 0, -0.575, 0.1));
    const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.12, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.1;
    floor.receiveShadow = true;
    add(floor);
    add(block(3, 0.02, 5.3, material.paving, 0, -0.012, 3.25));
    add(block(3.9, 0.03, 3, material.paving, -3.7, -0.012, 2));

    const home = house(material);
    home.position.set(0.6, 0, -1.8);
    add(home);

    // Balcony, its brackets and its railing.
    const deck = houseSize.floor + 0.1,
      front = -0.2;
    add(block(3.7, 0.1, 0.8, material.base, 0.95, deck - 0.1, front + 0.38));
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

    // Steps up to the balcony, with their rail.
    const from = 2.8 + stair.run * stair.count;
    for (let i = 0; i < stair.count; i++)
      add(block(stair.run, stair.rise * (i + 1), 0.78, material.stone, from - stair.run * (i + 0.5), 0, front + 0.39));
    add(forged(stairRail(from, stair, front + 0.74), "stepenista"));

    // The street front: wall, fence, pillars and the gate.
    for (const side of [-1, 1]) {
      add(block(0.46, 2, 0.46, material.stone, side * 1.75, 0, 4.7), block(0.6, 0.1, 0.6, material.base, side * 1.75, 2, 4.7));
      add(block(4.45, 0.45, 0.3, material.stone, side * 4.2, 0, 4.7), block(4.5, 0.07, 0.38, material.base, side * 4.2, 0.45, 4.7));
      const run = forged(fence(4.3, 0.95), "ograde");
      run.position.set(side < 0 ? -6.35 : 2.05, 0.52, 4.7);
      add(run);
      const lamp = lantern(material);
      lamp.position.set(side * 1.75, 2.1, 4.7);
      add(lamp);

      const hinge = new T.Group();
      hinge.position.set(side * 1.5, 0, 4.7);
      hinge.add(forged(gateLeaf(1.49, side < 0 ? 1 : -1), "kapije"));
      this.leaves.push(hinge);
      add(hinge);
    }

    // The terrace.
    const set = forged(terraceSet(), "namjestaj");
    set.position.set(-3.7, 0.02, 2.1);
    const bench = new T.Group();
    bench.add(forged(benchFrame(), "namjestaj"));
    for (const z of [-0.12, 0, 0.12]) bench.add(block(1.54, 0.025, 0.1, material.wood, 0, 0.44, z + 0.02));
    bench.add(block(1.54, 0.09, 0.025, material.wood, 0, 0.66, -0.2));
    bench.position.set(-5.15, 0.02, 1.2);
    bench.rotation.y = Math.PI / 2.3;
    const rack = forged(wineRack(), "namjestaj");
    rack.position.set(-2.45, 0.02, 0.85);
    add(set, bench, rack);

    const post = new T.Mesh(lampPost(1.9), material.iron);
    post.castShadow = true;
    post.position.set(-2.1, 0, 3.6);
    const top = lantern(material);
    top.position.set(-2.1, 1.92, 3.6);
    add(post, top);

    for (const [x, z, height] of [
      [-5.7, -3.6, 3.6],
      [-4.6, -4.6, 2.8],
      [5.6, -4.1, 3.8],
      [6.1, -2.4, 2.6],
    ]) {
      const item = cypress(material, height);
      item.position.set(x, 0, z);
      add(item);
    }
    for (const [x, z, size] of [
      [6, -0.7, 1],
      [-4.9, -1.2, 1.15],
    ]) {
      const item = tree(material, size);
      item.position.set(x, 0, z);
      add(item);
    }
    for (const [x, z] of [
      [-0.95, 0.05],
      [0.95, 0.05],
      [1.85, 3.9],
      [-1.75, 1],
    ]) {
      const planter = pot(material);
      planter.position.set(x, 0, z);
      add(planter);
    }
  }

  setView(view: View) {
    this.view = view;
    this.offTurn = this.offLift = this.speed = 0;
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
  }

  release(still = false) {
    this.held = false;
    if (still) this.speed = 0;
  }

  nudge(turn: number, lift: number) {
    this.offTurn += turn;
    this.offLift += lift;
  }

  async prepare(width: number, height: number) {
    this.resize(width, height);
    // Draw it once unseen: shaders, shapes and the shadow are then all on the card.
    await this.renderer.compileAsync(this.scene, this.camera);
    this.render({ progress: 0, time: 0, dt: 0, x: 0, y: 0 });
    this.state = "";
  }

  resize(width: number, height: number) {
    if (width === this.canvas.width && height === this.canvas.height) return;
    this.renderer.setSize(width, height, false);
    this.aspect = width / height;
    this.state = "";
  }

  render({ dt }: SceneFrame) {
    const pose = poses[this.view];
    const ease = (rate: number) => (this.still ? 1 : 1 - Math.exp(-dt * rate));

    // A flick keeps the model turning for a moment.
    if (!this.held && !this.still) {
      this.offTurn += this.speed * dt;
      this.speed *= Math.exp(-dt * 3.2);
    }
    this.offTurn = clamp(this.offTurn, -1.35 - pose.turn, 1.35 - pose.turn);
    this.offLift = clamp(this.offLift, 0.06 - pose.lift, 0.95 - pose.lift);

    // Dragging follows the hand closely; moves between parts are slower.
    const follow = ease(this.held || Math.abs(this.speed) > 0.05 ? 14 : 2.8);
    this.goal.set(...pose.at);
    this.target.lerp(this.goal, ease(2.8));
    this.turn += (pose.turn + this.offTurn - this.turn) * follow;
    this.lift += (pose.lift + this.offLift - this.lift) * follow;
    this.far += (pose.far - this.far) * ease(2.8);

    const before = this.open;
    this.open += ((this.view === "kapije" ? 0.34 : 0.02) - this.open) * ease(1.8);
    this.leaves.forEach((leaf, i) => (leaf.rotation.y = (i ? -1 : 1) * this.open * 1.45));

    let tint = 0;
    for (const [id, iron] of Object.entries(this.iron)) {
      const goal = id === this.view ? ember : black;
      iron.color.lerp(goal, ease(4));
      tint += iron.color.r;
    }

    // Nothing has moved: leave the last picture up.
    const state = [this.turn, this.lift, this.far, this.target.x, this.target.y, this.target.z, this.open, tint]
      .map((value) => value.toFixed(3))
      .join();
    if (state === this.state) return;
    this.state = state;

    const camera = this.camera;
    // A narrow frame needs the camera further back to keep the same width in view.
    const reach = this.far * Math.max(1, Math.pow(1.3 / this.aspect, 0.8));
    camera.aspect = this.aspect;
    camera.position.set(
      this.target.x + Math.sin(this.turn) * Math.cos(this.lift) * reach,
      this.target.y + Math.sin(this.lift) * reach,
      this.target.z + Math.cos(this.turn) * Math.cos(this.lift) * reach,
    );
    camera.lookAt(this.target);
    camera.updateProjectionMatrix();

    if (Math.abs(this.open - before) > 0.0002 || !this.renderer.info.render.frame) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, camera);
  }

  dispose() {
    disposeMeshes(this.scene);
    this.environment.dispose();
    releaseRenderer(this.renderer);
  }
}
