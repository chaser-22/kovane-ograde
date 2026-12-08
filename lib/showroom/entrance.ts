import * as T from "three";
import { concept } from "../catalog";
import type { LiveScene, SceneFrame } from "../use-scene";
import { buildIron } from "./forge";
import {
  createDust,
  createPipeline,
  createRenderer,
  disposeMeshes,
  environmentMap,
  loadTexture,
  releaseRenderer,
} from "./kit";
import { entranceMasonry } from "./masonry";

const { lerp, smoothstep, smootherstep, degToRad } = T.MathUtils;

/** The gate opens, the camera walks through, and focus racks to the house. */
export class EntranceScene implements LiveScene {
  private renderer = createRenderer(false);
  readonly canvas = this.renderer.domElement;
  readonly ready: Promise<unknown>;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(46, 1, 0.05, 80);
  private environment = environmentMap(this.renderer);
  private pipeline = createPipeline(this.renderer, this.scene, this.camera, {
    strength: 0.3,
    radius: 0.5,
    threshold: 0.94,
  });
  private sun = new T.DirectionalLight("#ffdcb4", 3.2);
  private dust = createDust(340, new T.Vector3(9, 3.2, 5.5), new T.Vector3(0, 1.5, 0.4));
  private backdrop = new T.ShaderMaterial({
    uniforms: { map: { value: null as T.Texture | null }, blur: { value: 0.9 }, exposure: { value: 0.96 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float blur, exposure;
      varying vec2 vUv;
      void main() {
        vec3 color = texture2D(map, vUv, blur).rgb * 2.0;
        vec2 spread = vec2(0.0011, 0.0019) * blur;
        for (int i = 0; i < 6; i++) {
          float a = float(i) * 1.0472;
          color += texture2D(map, vUv + vec2(cos(a), sin(a)) * spread, blur).rgb;
        }
        gl_FragColor = vec4(color / 8.0 * exposure, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  private villa = new T.Mesh(new T.PlaneGeometry(1672 / 941, 1), this.backdrop);
  private floor = new T.Mesh(new T.PlaneGeometry(40, 20), new T.ShadowMaterial({ opacity: 0.45, depthWrite: false }));
  private textures: T.Texture[] = [];
  private stone?: T.Texture;
  private gate?: ReturnType<typeof buildIron>;
  private masonry?: T.Group;
  private portrait: boolean | null = null;
  private aspect = 1;
  private height = 1;
  private opened = -1;
  private since: number | null = null;

  constructor() {
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 0.85;
    this.sun.position.set(-5.2, 4, 3.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.normalBias = 0.012;
    this.sun.shadow.radius = 3;
    Object.assign(this.sun.shadow.camera, { left: -6, right: 6, top: 5, bottom: -4, near: 0.5, far: 22 });
    const rim = new T.DirectionalLight("#ffbd74", 2.4);
    rim.position.set(4.5, 2.6, -3.5);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = -0.006;
    this.floor.receiveShadow = true;
    this.villa.position.z = -14;
    this.scene.add(this.sun, rim, new T.HemisphereLight("#ffeeda", "#6b5843", 0.8), this.floor, this.villa, this.dust);

    this.ready = Promise.all([loadTexture("/showroom/villa-hd.webp"), loadTexture("/showroom/limestone.webp")]).then(
      ([villa, stone]) => {
        stone.wrapS = stone.wrapT = T.RepeatWrapping;
        stone.anisotropy = 8;
        villa.anisotropy = 8;
        this.textures.push(villa, stone);
        this.stone = stone;
        this.backdrop.uniforms.map.value = villa;
      },
    );
  }

  private layout(portrait: boolean) {
    if (portrait === this.portrait || !this.stone) return;
    this.portrait = portrait;
    this.clearGate();
    // Narrow and squarish screens get a taller, tighter leaf so the ironwork stays legible.
    this.gate = buildIron(concept("classic", "black", portrait ? 262 : 380, portrait ? 204 : 180, "sphere"));
    this.masonry = entranceMasonry(this.gate.width, this.gate.height, this.stone);
    this.scene.add(this.gate.root, this.masonry);
    this.opened = -1;
  }

  private clearGate() {
    if (this.gate) {
      this.scene.remove(this.gate.root);
      this.gate.dispose();
    }
    if (this.masonry) {
      this.scene.remove(this.masonry);
      disposeMeshes(this.masonry);
    }
  }

  async prepare(width: number, height: number) {
    this.resize(width, height);
    await this.pipeline.compile();
  }

  resize(width: number, height: number) {
    this.pipeline.setSize(width, height);
    this.aspect = width / height;
    this.height = height;
    // Below this shape the wide gate would no longer fit at the same distance.
    this.layout(this.aspect < 1.23);
  }

  render({ progress, time: now, x, y }: SceneFrame) {
    const gate = this.gate;
    if (!gate) return;
    // Motion counts from the first frame, which therefore matches the still it replaces.
    const time = now - (this.since ??= now);
    const camera = this.camera,
      portrait = this.portrait!;
    const open = smootherstep(progress, 0.08, 0.6),
      forward = smootherstep(progress, 0.24, 0.94),
      approach = smoothstep(progress, 0, 0.3);
    gate.open(open);
    if (Math.abs(open - this.opened) > 0.002) {
      this.opened = open;
      this.renderer.shadowMap.needsUpdate = true;
    }

    camera.aspect = this.aspect;
    camera.fov = lerp(portrait ? 52 : 46, 52, forward);
    const tangent = Math.tan(degToRad(camera.fov / 2));
    const span = gate.width + (portrait ? 0.42 : 1.5);
    const start = Math.max(portrait ? 5.2 : 5.1, span / (2 * Math.tan(degToRad(portrait ? 26 : 23)) * this.aspect));
    const drift = Math.sin(time * 0.3);
    camera.position.set(
      x * 0.26 * (1 - forward * 0.6) + drift * 0.03,
      lerp(1.32, 1.52, forward) - y * 0.07,
      lerp(start - approach * 0.25, -1.35, forward),
    );
    camera.rotation.set(0, x * -0.012, 0);
    camera.updateProjectionMatrix();
    // Lens shift keeps verticals true while seating the gate below the headline.
    const shift = lerp(portrait ? 0.2 : 0.17, 0.06, forward);
    camera.projectionMatrix.elements[9] = shift;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    // The house is sized to the gate, not to the screen: the stills are cropped by
    // CSS, so only then do they line up with this first frame on every screen.
    // Only the camera moves the photograph after that.
    const distance = start + 14;
    const scale = !portrait ? 6.29 : this.aspect > 0.6 ? 5.61 : 7.3;
    // Screens wider than 22:10 enlarge it rather than show its edge.
    const widest = distance * Math.tan(degToRad(portrait ? 26 : 23)) * this.aspect + 0.5;
    const size = Math.max((scale * distance) / start, widest / (0.438 * (1672 / 941)));
    this.villa.scale.setScalar(size);
    // Nudged left to centre the door.
    this.villa.position.set(-0.062 * size * (1672 / 941), 1.32 + size * 0.07, -14);
    this.backdrop.uniforms.blur.value = 0.95 * (1 - forward);

    const door = new T.Vector3(0, 1.4, -14).project(camera);
    const grade = this.pipeline.uniforms;
    grade.center.value.set(door.x * 0.5 + 0.5, door.y * 0.5 + 0.5);
    grade.glow.value = smoothstep(progress, 0.16, 0.6) * (1 - 0.75 * smoothstep(progress, 0.7, 1));
    grade.time.value = time;
    grade.vignette.value = 0.34 - tangent * 0.08;
    const dust = this.dust.material as T.ShaderMaterial;
    dust.uniforms.time.value = time;
    dust.uniforms.height.value = this.height;
    this.pipeline.render();
  }

  dispose() {
    this.clearGate();
    disposeMeshes(this.dust);
    disposeMeshes(this.villa);
    disposeMeshes(this.floor);
    this.textures.forEach((texture) => texture.dispose());
    this.environment.dispose();
    this.sun.shadow.dispose();
    this.pipeline.dispose();
    releaseRenderer(this.renderer);
  }
}
