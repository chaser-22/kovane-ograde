// The opening scene: a gate that is first a drawing and then iron, standing in a
// white studio. Scrolling forges the second leaf, opens both and walks through.
// Nothing in it is clicked or pressed.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { LiveScene, SceneFrame } from "../use-scene";
import { forgeGate, type Member, type Part } from "./gate";
import { createRenderer, daylight, disposeMeshes, releaseRenderer, studioEnvironment } from "./kit";

const { clamp, lerp, smoothstep, smootherstep, degToRad } = T.MathUtils;

const hinge = 2.02;
/** Past this value of a part's clock every bar of it is solid. */
const complete = 1.32;
const parts = ["left", "right", "frame"] as const;

/** A shader that shows each bar only as far as its clock has run. */
function grows<M extends T.Material>(material: M, clock: { value: number }, key: string, tip?: string) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uT = clock;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float along;\nattribute vec2 birth;\nvarying float vBorn;",
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBorn = birth.x + along * birth.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uT;\nvarying float vBorn;")
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (uT <= vBorn) discard;");
    // The working end glows, and only the working end.
    if (tip) shader.fragmentShader = shader.fragmentShader.replace("#include <dithering_fragment>", tip);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

const hotEnd = /* glsl */ `#include <dithering_fragment>
  float hot = exp(-(uT - vBorn) * 26.0) * step(uT, ${complete.toFixed(2)});
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.93, 0.36, 0.06), hot);`;

export class GateScene implements LiveScene {
  private renderer = createRenderer();
  readonly canvas = this.renderer.domElement;
  readonly ready = Promise.resolve();
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(30, 1, 0.1, 60);
  private environment = studioEnvironment(this.renderer);
  private drawn = { left: { value: 0 }, right: { value: 0 }, frame: { value: 0 } };
  private forged = { left: { value: 0 }, right: { value: 0 }, frame: { value: 0 } };
  private leaves = {} as Record<Part, T.Group>;
  private measures = new T.MeshBasicMaterial({ color: "#b4481a", transparent: true });
  private labels: { node: HTMLElement; at: T.Vector3 }[] = [];
  private since: number | null = null;
  private aspect = 1;
  private state = "";
  private spot = new T.Vector3();

  constructor() {
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 0.7;
    daylight(this.scene, 7);
    this.buildGate();
    this.buildStudio();
  }

  private buildGate() {
    const { members, geometry } = forgeGate();
    for (const part of parts) {
      const pivot = part === "left" ? -hinge : part === "right" ? hinge : 0;
      const clock = this.forged[part];

      const iron = grows(
        new T.MeshStandardMaterial({ color: "#222429", metalness: 0.7, roughness: 0.36 }),
        clock,
        "iron",
        hotEnd,
      );
      const solid = new T.Mesh(geometry[part], iron);
      solid.castShadow = solid.receiveShadow = true;
      solid.customDepthMaterial = grows(new T.MeshDepthMaterial(), clock, "iron-shadow");

      const lines = new T.Mesh(
        drawing(members.filter((member) => member.part === part)),
        grows(new T.MeshBasicMaterial({ color: "#55575a", toneMapped: false }), this.drawn[part], "ink", hotEnd),
      );

      const group = new T.Group();
      group.position.x = pivot;
      for (const mesh of [solid, lines]) {
        mesh.position.x = -pivot;
        mesh.frustumCulled = false;
        group.add(mesh);
      }
      this.leaves[part] = group;
      this.scene.add(group);
    }
  }

  private buildStudio() {
    const plaster = new T.MeshStandardMaterial({ color: "#d9d4c8", roughness: 0.96 });
    const block = (w: number, h: number, d: number, x: number, y: number) => {
      const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), plaster);
      mesh.position.set(x, y, 0);
      mesh.castShadow = mesh.receiveShadow = true;
      this.scene.add(mesh);
    };
    for (const side of [-1, 1]) {
      block(0.46, 2.3, 0.46, side * 2.45, 1.15);
      block(0.6, 0.09, 0.6, side * 2.45, 2.345);
    }
    // The floor is the page itself: only the shadows on it are drawn.
    const floor = new T.Mesh(new T.PlaneGeometry(24, 16), new T.ShadowMaterial({ opacity: 0.17, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Dimension lines, as on a workshop drawing: the measures are the visitor's own.
    const rule = (w: number, h: number, x: number, y: number) => {
      const mesh = new T.Mesh(new T.PlaneGeometry(w, h), this.measures);
      mesh.position.set(x, y, 0);
      this.scene.add(mesh);
    };
    rule(4.04, 0.008, 0, 3.55);
    for (const x of [-2.02, 2.02]) rule(0.008, 0.18, x, 3.55);
    rule(0.008, 2.52, -3.02, 1.26);
    for (const y of [0.004, 2.52]) rule(0.18, 0.008, -3.02, y);
  }

  /** The words that sit on the two dimension lines. */
  setLabels(width: HTMLElement | null, height: HTMLElement | null) {
    this.labels = [];
    if (width) this.labels.push({ node: width, at: new T.Vector3(0, 3.55, 0) });
    if (height) this.labels.push({ node: height, at: new T.Vector3(-3.02, 1.26, 0) });
    this.state = "";
  }

  async prepare(width: number, height: number) {
    this.resize(width, height);
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  resize(width: number, height: number) {
    if (width === this.canvas.width && height === this.canvas.height) return;
    this.renderer.setSize(width, height, false);
    this.aspect = width / height;
    this.state = "";
  }

  render({ progress, time: now, x, y }: SceneFrame) {
    const time = now - (this.since ??= now);
    const camera = this.camera;
    const wide = this.aspect > 1.05;
    // A tablet held upright has less room under the gate than a phone does.
    const tablet = !wide && this.aspect > 0.62;

    // On arrival the gate is drawn, then the frame and one leaf turn to iron.
    const sketch = smootherstep(time, 0.1, 2.3) * 1.45;
    const first = smoothstep(time, 1.3, 4.2) * complete;
    const second = smoothstep(progress, 0.05, 0.38) * complete;
    const front = smootherstep(progress, 0.05, 0.4),
      open = smootherstep(progress, 0.5, 0.74),
      through = smootherstep(progress, 0.62, 0.94);
    const measured = 1 - smoothstep(progress, 0.4, 0.5);

    // A still picture is not drawn again: the page stays free for everything else.
    const state = [sketch, first, second, progress, x, y].map((value) => value.toFixed(3)).join();
    if (state === this.state) return;
    this.state = state;

    for (const part of parts) {
      this.drawn[part].value = sketch;
      this.forged[part].value = part === "right" ? Math.max(second, smoothstep(progress, 0.4, 0.45) * complete) : first;
    }
    this.leaves.left.rotation.y = open * 1.7;
    this.leaves.right.rotation.y = -open * 1.7;
    this.measures.opacity = smoothstep(time, 1, 2) * measured;

    camera.aspect = this.aspect;
    const tan = Math.tan(degToRad(camera.fov / 2));
    const fit = (across: number, down: number) => Math.max(3.1 / (tan * this.aspect * across), 2 / (tan * down));
    const near = wide ? fit(0.57, 0.76) : fit(tablet ? 0.82 : 0.96, 0.5);
    const far = wide ? fit(0.66, 0.55) : fit(tablet ? 0.82 : 0.96, 0.5);
    const distance = lerp(lerp(near, far, front), -0.6, through);
    const arrive = smootherstep(time, 0, 3.6);
    // The pointer only shifts the viewpoint a little.
    const yaw = (lerp(-0.5, -0.24, arrive) * (1 - front) + x * 0.06) * (1 - through);
    camera.position.set(Math.sin(yaw) * Math.max(distance, 0), 1.75 - y * 0.12 * (1 - through), Math.cos(yaw) * distance);
    camera.rotation.set(0, yaw, 0);
    camera.updateProjectionMatrix();
    // The lens is shifted, not turned: room for the words without tilting the posts.
    camera.projectionMatrix.elements[8] = wide ? -0.4 * (1 - front) : 0;
    camera.projectionMatrix.elements[9] = (wide ? -0.34 * front : tablet ? -0.38 : -0.22) * (1 - through);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();

    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, camera);

    for (const label of this.labels) {
      this.spot.copy(label.at).project(camera);
      const left = ((this.spot.x + 1) / 2) * this.canvas.clientWidth,
        top = ((1 - this.spot.y) / 2) * this.canvas.clientHeight;
      label.node.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
      label.node.style.opacity = String(clamp(this.measures.opacity, 0, 1));
    }
  }

  dispose() {
    disposeMeshes(this.scene);
    this.environment.dispose();
    releaseRenderer(this.renderer);
  }
}

/** The members of the gate as fine pencil lines, drawn in the order they are forged. */
function drawing(members: Member[]) {
  const lines = members.map((member) => {
    const length = member.curve.getLength();
    const segments = member.curve instanceof T.LineCurve3 ? 1 : Math.round(clamp(length * 30, 8, 120));
    const source = new T.TubeGeometry(member.curve, segments, 0.0045, 3, false);
    const geometry = source.toNonIndexed();
    source.dispose();
    const uv = geometry.getAttribute("uv");
    const along = Float32Array.from({ length: uv.count }, (_, i) => uv.getX(i));
    geometry.setAttribute("along", new T.BufferAttribute(along, 1));
    geometry.setAttribute(
      "birth",
      new T.Float32BufferAttribute(Array.from({ length: uv.count }, () => [member.start, member.dur]).flat(), 2),
    );
    geometry.deleteAttribute("uv");
    return geometry;
  });
  const merged = mergeGeometries(lines)!;
  lines.forEach((line) => line.dispose());
  return merged;
}
