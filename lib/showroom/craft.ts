import * as T from "three";
import { concept } from "../catalog";
import type { LiveScene, SceneFrame } from "../use-scene";
import { materialsOf } from "./collection";
import { buildIron } from "./forge";
import { createPipeline, createRenderer, disposeMeshes, environmentMap, releaseRenderer, Sparks } from "./kit";

const { lerp, smootherstep, smoothstep, clamp, degToRad } = T.MathUtils;

const design = concept("classic", "black", 340, 185, "sphere");

const background = "#121410";

/** Every hard edge of the model, ordered left to right so it can be drafted. */
function blueprint(root: T.Object3D) {
  root.updateMatrixWorld(true);
  const segments: { key: number; points: number[] }[] = [];
  const a = new T.Vector3(),
    b = new T.Vector3(),
    matrix = new T.Matrix4(),
    instance = new T.Matrix4();
  root.traverse((item) => {
    if (!(item instanceof T.Mesh)) return;
    const edges = new T.EdgesGeometry(item.geometry, 40);
    const position = edges.attributes.position;
    const copies = item instanceof T.InstancedMesh ? item.count : 1;
    for (let copy = 0; copy < copies; copy++) {
      matrix.copy(item.matrixWorld);
      if (item instanceof T.InstancedMesh) {
        item.getMatrixAt(copy, instance);
        matrix.multiply(instance);
      }
      for (let i = 0; i < position.count; i += 2) {
        a.fromBufferAttribute(position, i).applyMatrix4(matrix);
        b.fromBufferAttribute(position, i + 1).applyMatrix4(matrix);
        const key = (a.x + b.x) / 2 + (a.y + b.y) * 0.18;
        segments.push({ key, points: [a.x, a.y, a.z, b.x, b.y, b.z] });
      }
    }
    edges.dispose();
  });
  segments.sort((first, second) => first.key - second.key);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(segments.flatMap((s) => s.points), 3));
  return geometry;
}

function lines(points: number[], color: string) {
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  return new T.LineSegments(geometry, new T.LineBasicMaterial({ color, transparent: true, fog: false }));
}

export type CraftLabel = { x: number; y: number; opacity: number };

/** Blueprint, then raw steel, then the finished surface, all on one scroll. */
export class CraftScene implements LiveScene {
  private renderer = createRenderer(false);
  readonly canvas = this.renderer.domElement;
  readonly ready = Promise.resolve();
  /** Screen positions (0 → 1) of the two dimension labels. */
  readonly labels: { width: CraftLabel; height: CraftLabel } = {
    width: { x: 0, y: 0, opacity: 0 },
    height: { x: 0, y: 0, opacity: 0 },
  };
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(28, 1, 0.05, 60);
  private environment = environmentMap(this.renderer);
  private pipeline = createPipeline(this.renderer, this.scene, this.camera, {
    strength: 0.52,
    radius: 0.5,
    threshold: 0.9,
  });
  private raw = buildIron(design);
  private done = buildIron(design);
  private steel = new T.MeshStandardMaterial({ color: "#6b6e73", metalness: 0.9, roughness: 0.44 });
  private draft: T.LineSegments;
  private dimensions: T.LineSegments;
  private belowRaw = new T.Plane(new T.Vector3(0, -1, 0), -1);
  private aboveRaw = new T.Plane(new T.Vector3(0, 1, 0), 0);
  private belowDone = new T.Plane(new T.Vector3(0, -1, 0), -1);
  private aboveDraft = new T.Plane(new T.Vector3(0, 1, 0), 1);
  private seam: T.Mesh;
  private sparks = new Sparks();
  private owed = 0;
  private warm = new T.PointLight("#ffb261", 0, 8, 1.6);
  private sun = new T.DirectionalLight("#e9eef5", 2.4);
  private floor = new T.Mesh(
    new T.PlaneGeometry(40, 24),
    new T.MeshStandardMaterial({ color: "#12130f", roughness: 0.96, transparent: true }),
  );
  private grid = new T.Mesh(
    new T.PlaneGeometry(30, 18),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { strength: { value: 1 } },
      vertexShader: /* glsl */ `
        varying vec2 vPoint;
        void main() {
          vPoint = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float strength;
        varying vec2 vPoint;
        float rule(float spacing) {
          vec2 cell = vPoint / spacing;
          vec2 d = abs(fract(cell - 0.5) - 0.5) / fwidth(cell);
          return 1.0 - min(min(d.x, d.y), 1.0);
        }
        void main() {
          float fade = smoothstep(8.0, 1.0, length(vPoint * vec2(0.8, 1.2)));
          float alpha = (rule(0.2) * 0.055 + rule(1.0) * 0.12) * fade * strength;
          gl_FragColor = vec4(0.73, 0.6, 0.42, alpha);
        }`,
    }),
  );
  private aspect = 1;

  constructor() {
    this.renderer.localClippingEnabled = true;
    this.scene.background = new T.Color(background);
    this.scene.fog = new T.Fog(background, 12, 24);
    this.scene.environment = this.environment.texture;
    // Keep the studio reflections off the floor so it stays a dark workshop.
    Object.assign(this.floor.material, { envMap: this.environment.texture, envMapIntensity: 0.08 });
    this.sun.position.set(-3, 4.5, 4);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.008;
    Object.assign(this.sun.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5 });
    const rim = new T.DirectionalLight("#ffc17a", 2.6);
    rim.position.set(4, 2.5, -2.5);
    this.warm.position.set(-1.7, 1.5, 1.2);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.004;
    this.floor.receiveShadow = true;
    this.grid.position.set(0, 1, -0.7);

    this.done.root.updateMatrixWorld(true);
    this.draft = new T.LineSegments(
      blueprint(this.done.root),
      new T.LineBasicMaterial({ color: "#d2b180", transparent: true, opacity: 0.85, clippingPlanes: [this.aboveDraft] }),
    );
    for (const material of materialsOf(this.done.root)) {
      material.clippingPlanes = [this.belowDone];
      material.clipShadows = true;
    }
    this.steel.clippingPlanes = [this.belowRaw, this.aboveRaw];
    this.steel.clipShadows = true;
    this.raw.root.traverse((item) => {
      if (item instanceof T.Mesh) item.material = this.steel;
    });

    const w = this.done.width / 2,
      h = this.done.height;
    const points = [
      // Width below the gate, height to its left, each with end ticks.
      -w, -0.17, 0, w, -0.17, 0, -w, -0.24, 0, -w, -0.04, 0, w, -0.24, 0, w, -0.04, 0,
      -w - 0.24, 0, 0, -w - 0.24, h, 0, -w - 0.31, 0, 0, -w - 0.11, 0, 0, -w - 0.31, h, 0, -w - 0.11, h, 0,
    ];
    this.dimensions = lines(points, "#b9a17d");
    this.seam = new T.Mesh(
      new T.BoxGeometry(this.done.width + 0.35, 0.006, 0.006),
      new T.MeshBasicMaterial({ color: new T.Color(5, 2.3, 0.7), fog: false }),
    );
    this.seam.position.z = 0.07;
    this.scene.add(
      this.sun,
      rim,
      this.warm,
      new T.HemisphereLight("#dfe3e8", "#2a2419", 0.7),
      this.floor,
      this.grid,
      this.raw.root,
      this.done.root,
      this.draft,
      this.dimensions,
      this.seam,
      this.sparks.object,
    );
  }

  resize(width: number, height: number) {
    this.aspect = width / height;
    this.pipeline.setSize(width, height);
  }

  render({ progress, enter, time, dt, x, y }: SceneFrame) {
    const gate = this.done,
      top = gate.height + 0.4;
    const drafted = clamp(smoothstep(enter, 0.35, 1) * 0.35 + smoothstep(progress, 0, 0.22) * 0.65, 0, 1);
    const steel = smootherstep(progress, 0.29, 0.56),
      paint = smootherstep(progress, 0.65, 0.88);
    const rawAt = steel > 0 ? lerp(-0.05, top, steel) : -1,
      doneAt = paint > 0 ? lerp(-0.05, top, paint) : -1;
    this.belowRaw.constant = rawAt;
    this.aboveRaw.constant = -Math.max(doneAt, -0.5);
    this.belowDone.constant = doneAt;
    this.aboveDraft.constant = -rawAt;
    const count = this.draft.geometry.attributes.position.count;
    this.draft.geometry.setDrawRange(0, Math.floor((count * drafted) / 2) * 2);

    const plan = drafted * (1 - smoothstep(progress, 0.27, 0.36));
    (this.dimensions.material as T.LineBasicMaterial).opacity = plan;
    (this.grid.material as T.ShaderMaterial).uniforms.strength.value = 1 - 0.75 * smoothstep(progress, 0.3, 0.7);
    (this.floor.material as T.MeshStandardMaterial).opacity = smoothstep(progress, 0.28, 0.45);
    this.warm.intensity = paint * 4.2;

    const sweeping = steel > 0.002 && steel < 0.998 ? rawAt : paint > 0.002 && paint < 0.998 ? doneAt : null;
    this.seam.visible = sweeping !== null;
    if (sweeping !== null) {
      this.seam.position.y = sweeping;
      this.owed += dt * 340;
      while (this.owed >= 1) {
        this.owed--;
        if (sweeping > 0 && sweeping < gate.height)
          this.sparks.emit((Math.random() - 0.5) * gate.width, sweeping, 0.06);
      }
    } else this.owed = 0;
    this.sparks.update(dt);

    const camera = this.camera,
      portrait = this.aspect < 0.9;
    camera.aspect = this.aspect;
    const tangent = Math.tan(degToRad(14));
    // On wide screens the copy column takes the left, so the model fits the rest.
    const far = Math.max(
      (gate.width * (portrait ? 1.38 : 1.17)) / (2 * tangent * this.aspect * (portrait ? 1 : 0.62)),
      (gate.height * 1.9) / (2 * tangent),
    );
    const turn = smootherstep(progress, 0.24, 0.56),
      close = smootherstep(progress, 0.66, 0.97);
    const yaw = lerp(lerp(0, 0.5, turn), -0.34, close) + x * 0.06 + Math.sin(time * 0.22) * 0.01 * turn;
    const pitch = lerp(lerp(0, 0.14, turn), 0.08, close) + y * 0.025;
    const distance = lerp(far, far * (portrait ? 0.7 : 0.52), close);
    const target = new T.Vector3(lerp(0, -gate.width * 0.2, close), lerp(gate.height * 0.5, gate.height * 0.55, close), 0);
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = portrait ? 0 : -0.34;
    camera.projectionMatrix.elements[9] = portrait ? -0.3 : 0;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();

    this.place(this.labels.width, new T.Vector3(0, -0.17, 0), plan);
    this.place(this.labels.height, new T.Vector3(-gate.width / 2 - 0.24, gate.height / 2, 0), plan);
    this.pipeline.uniforms.time.value = time;
    this.pipeline.uniforms.vignette.value = 0.4;
    this.pipeline.render();
  }

  private place(label: CraftLabel, point: T.Vector3, opacity: number) {
    point.project(this.camera);
    label.x = point.x * 0.5 + 0.5;
    label.y = 0.5 - point.y * 0.5;
    label.opacity = opacity;
  }

  dispose() {
    this.raw.dispose();
    this.done.dispose();
    this.steel.dispose();
    for (const item of [this.draft, this.dimensions, this.seam, this.floor, this.grid, this.sparks.object])
      disposeMeshes(item);
    this.environment.dispose();
    this.sun.shadow.dispose();
    this.pipeline.dispose();
    releaseRenderer(this.renderer);
  }
}
