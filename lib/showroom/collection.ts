import * as T from "three";
import type { GateDesign } from "../catalog";
import type { LiveScene, SceneFrame } from "../use-scene";
import { buildIron } from "./forge";
import { createRenderer, disposeMeshes, environmentMap, releaseRenderer } from "./kit";
import { collectionIndex } from "./timeline";

const { lerp, clamp, degToRad } = T.MathUtils;

const designs: GateDesign[] = [
  { style: "modern", finish: "anthracite", width: 330, height: 182, ornament: false, cap: "flat" },
  { style: "classic", finish: "black", width: 330, height: 182, ornament: true, motif: "scroll", cap: "sphere" },
  { style: "privacy", finish: "bronze", width: 330, height: 182, ornament: false, cap: "pyramid" },
];

export function materialsOf(root: T.Object3D) {
  const found = new Set<T.Material>();
  root.traverse((item) => {
    if (item instanceof T.Mesh) found.add(item.material as T.Material);
  });
  return [...found];
}

export class CollectionScene implements LiveScene {
  private renderer = createRenderer(true);
  readonly canvas = this.renderer.domElement;
  readonly ready = Promise.resolve();
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(30, 1, 0.05, 60);
  private environment = environmentMap(this.renderer);
  private sun = new T.DirectionalLight("#ffe6bd", 3.2);
  private floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: 0.24, depthWrite: false }));
  private gates = designs.map((design) => buildIron(design));
  // Each pair of planes keeps one slice of space for one gate.
  private clips = designs.map(() => [
    new T.Plane(new T.Vector3(-1, 0, 0), 10),
    new T.Plane(new T.Vector3(1, 0, 0), 10),
  ]);
  private blade = new T.Mesh(
    new T.PlaneGeometry(0.2, 2.65),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { strength: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float strength;
        varying vec2 vUv;
        void main() {
          float line = exp(-pow((vUv.x - 0.5) * 90.0, 2.0));
          float halo = exp(-pow((vUv.x - 0.5) * 8.0, 2.0)) * 0.35;
          float ends = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
          gl_FragColor = vec4(0.75, 0.55, 0.3, (line + halo) * ends * strength);
        }`,
    }),
  );
  private aspect = 1;

  constructor() {
    this.renderer.localClippingEnabled = true;
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 0.9;
    this.sun.position.set(-3.5, 5, 4.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.008;
    this.sun.shadow.radius = 4;
    Object.assign(this.sun.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5 });
    const rim = new T.DirectionalLight("#ffd29a", 1.8);
    rim.position.set(4, 2, -3);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.blade.position.set(0, 1.05, 0.08);
    this.scene.add(this.sun, rim, new T.HemisphereLight("#fff8ea", "#8a7960", 1.1), this.floor, this.blade);
    this.gates.forEach((gate, i) => {
      for (const material of materialsOf(gate.root)) {
        material.clippingPlanes = this.clips[i];
        material.clipShadows = true;
      }
      this.scene.add(gate.root);
    });
  }

  resize(width: number, height: number) {
    this.aspect = width / height;
    if (this.canvas.width !== width || this.canvas.height !== height) this.renderer.setSize(width, height, false);
  }

  render({ progress, time, x, y }: SceneFrame) {
    const index = collectionIndex(progress);
    const reach = this.gates[0].width / 2 + 0.2;
    const edge = (boundary: number) => lerp(reach, -reach, clamp(index - boundary, 0, 1));
    this.gates.forEach((gate, i) => {
      const upper = i < 2 ? edge(i) : reach,
        lower = i > 0 ? edge(i - 1) : -reach;
      this.clips[i][0].constant = upper;
      this.clips[i][1].constant = -lower;
      gate.root.visible = upper - lower > 0.001;
    });
    const part = index % 1;
    const wiping = Math.sin(Math.PI * part);
    this.blade.position.x = edge(Math.min(1, Math.floor(index)));
    (this.blade.material as T.ShaderMaterial).uniforms.strength.value = wiping;
    this.blade.visible = wiping > 0.001;

    const portrait = this.aspect < 0.9;
    const camera = this.camera;
    camera.aspect = this.aspect;
    camera.fov = 30;
    const tangent = Math.tan(degToRad(15));
    const width = this.gates[0].width;
    const distance = Math.max((width * (portrait ? 1.1 : 1.32)) / (2 * tangent * this.aspect), 2.7 / (2 * tangent * 0.7));
    const yaw = lerp(-0.42, 0.34, progress) + x * 0.09 + Math.sin(time * 0.25) * 0.015;
    const pitch = 0.1 + y * 0.03;
    const target = new T.Vector3(0, 0.98, 0);
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(distance)
      .add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9] = portrait ? -0.06 : 0.08;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.renderer.render(this.scene, camera);
  }

  dispose() {
    this.gates.forEach((gate) => gate.dispose());
    disposeMeshes(this.floor);
    disposeMeshes(this.blade);
    this.environment.dispose();
    this.sun.shadow.dispose();
    releaseRenderer(this.renderer);
  }
}
