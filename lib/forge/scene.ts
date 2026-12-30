// The opening scene: a gate forged out of glowing iron between two stone
// pillars. It answers the pointer, cools, swings open and lets the camera
// through to a real photograph.
import * as T from "three";
import { cypress, createMaterials, block, glowSprite, house, lantern, olive, pot } from "../yard/house";
import type { LiveScene, SceneFrame } from "../use-scene";
import { forgeGate, type Member, type Part } from "./gate";
import { createPipeline, createRenderer, disposeMeshes, loadTexture, releaseRenderer } from "./kit";
import { horizon, sky, workshopLight } from "./night";
import { Sparks } from "./sparks";
import { surfaces, tiled } from "./textures";

const { clamp, lerp, smoothstep, smootherstep, degToRad } = T.MathUtils;

const emberCount = 200;
const hinge = 2.02;

/** Colours of hot steel, from dull red to nearly white. Above 1 they bloom. */
const heatShader = /* glsl */ `
  vec3 hot(float h) {
    vec3 c = mix(vec3(0.0), vec3(0.42, 0.025, 0.0), smoothstep(0.02, 0.34, h));
    c = mix(c, vec3(1.7, 0.36, 0.015), smoothstep(0.34, 0.66, h));
    return mix(c, vec3(3.4, 2.0, 0.75), smoothstep(0.66, 1.0, h));
  }`;

/** What a bar needs to know to appear along its length and ring when struck. */
const growVertex = {
  head: /* glsl */ `#include <common>
    attribute float along;
    attribute vec2 birth;
    uniform vec3 uStrike;
    uniform float uStrikeAge;
    varying float vAlong;
    varying vec2 vBirth;
    varying vec3 vPlace;`,
  body: /* glsl */ `#include <begin_vertex>
    vAlong = along;
    vBirth = birth;
    // The gate as it stands closed, whichever way it has swung since.
    vPlace = position;
    float away = distance(position.xy, uStrike.xy);
    transformed.z += sin(away * 17.0 - uStrikeAge * 34.0) * 0.022 * exp(-uStrikeAge * 4.0) * exp(-away * 1.3);`,
};

/** A picture shown through a circle that grows from the middle of the screen. */
function revealMaterial() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: { map: { value: null as T.Texture | null }, uOpen: { value: 0 }, uAspect: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec4 vClip;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vClip = gl_Position;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uOpen, uAspect;
      varying vec2 vUv;
      varying vec4 vClip;
      void main() {
        vec2 at = vClip.xy / vClip.w;
        float away = length(at * vec2(uAspect, 1.0));
        float radius = uOpen * (length(vec2(uAspect, 1.0)) + 0.35);
        float inside = 1.0 - smoothstep(radius - 0.22, radius, away);
        float rim = exp(-pow((away - radius + 0.1) * 13.0, 2.0)) * (1.0 - uOpen) * smoothstep(0.0, 0.15, uOpen);
        vec3 color = texture2D(map, vUv).rgb * 0.5 + vec3(1.6, 0.55, 0.1) * rim;
        gl_FragColor = vec4(color, max(inside, rim));
      }`,
  });
}

export class ForgeScene implements LiveScene {
  private renderer = createRenderer(false);
  readonly canvas = this.renderer.domElement;
  readonly ready: Promise<unknown>;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(40, 1, 0.1, 60);
  private environment = workshopLight(this.renderer);
  private pipeline = createPipeline(this.renderer, this.scene, this.camera, {
    strength: 0.6,
    radius: 0.5,
    threshold: 0.92,
  });
  private uniforms = {
    uT: { value: 0 },
    uGlow: { value: 1 },
    uTime: { value: 0 },
    uPointer: { value: new T.Vector3(99, 99, 0) },
    uPointerHeat: { value: 0 },
    uStrike: { value: new T.Vector3(99, 99, 0) },
    uStrikeAge: { value: 9 },
  };
  private members: Member[] = [];
  private leaves: Record<Part, T.Group | null> = { left: null, right: null, frame: null };
  private samples: { x: number; y: number; at: number }[] = [];
  private photo = new T.Mesh(new T.PlaneGeometry(1, 1), revealMaterial());
  private photoRatio = 4 / 3;

  private sky = sky();
  private key = new T.DirectionalLight("#b9c8e6", 1.5);
  private forgeLight = new T.PointLight("#ff6a1d", 0, 8, 1.6);
  private touchLight = new T.PointLight("#ff8a35", 0, 3.5, 1.8);
  private sparks = new Sparks();
  private embers = this.createEmbers();

  private aspect = 1;
  private height = 1;
  private since: number | null = null;
  private activity = 1;
  private last = 0;
  private lastOpen = -1;
  private windows: T.MeshStandardMaterial[] = [];
  private lamps: T.PointLight[] = [];
  private pointerWant = 0;
  private pointerAt = new T.Vector2(9, 9);
  private struckAt: T.Vector2 | null = null;
  private shake = 0;
  private raycaster = new T.Raycaster();
  private plane = new T.Plane(new T.Vector3(0, 0, 1), 0);
  private hitPoint = new T.Vector3();
  private tip = new T.Vector3();
  private heart = new T.Vector3();

  constructor() {
    const renderer = this.renderer;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.autoUpdate = false;
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 0.95;
    this.scene.fog = new T.Fog(horizon, 11, 34);

    // Moonlight casts the shadows; a warm lamp and a cool rim model the iron.
    const key = this.key;
    key.position.set(-5, 7.5, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 8, bottom: -6, near: 1, far: 30 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    key.shadow.radius = 3;
    const fill = new T.DirectionalLight("#ffd2a0", 1.5);
    fill.position.set(3, 2.5, 5);
    const rim = new T.DirectionalLight("#86a8d8", 2.6);
    rim.position.set(4, 3, -4);
    this.forgeLight.position.set(0, 0.7, 0.9);
    this.scene.add(key, fill, rim, this.forgeLight, this.touchLight, new T.HemisphereLight("#46557a", "#21150c", 0.9));

    this.photo.position.z = -7;
    this.photo.renderOrder = 20;
    this.photo.visible = false;
    this.scene.add(this.sky, this.sparks.mesh, this.embers, this.photo);

    this.ready = this.build();
  }

  private async build() {
    const [surface, photo] = await Promise.all([surfaces(), loadTexture("/hero/01.webp")]);
    photo.anisotropy = 8;
    const image = photo.image as { width: number; height: number };
    this.photoRatio = image.width / image.height;
    this.photo.material.uniforms.map.value = photo;
    this.buildGate(surface.hammered);
    await new Promise((resolve) => setTimeout(resolve));
    this.buildYard(surface);
  }

  private buildGate(hammered: { normalMap: T.Texture; roughnessMap?: T.Texture }) {
    const { members, geometry } = forgeGate();
    this.members = members;
    const iron = this.iron(hammered);
    const depth = this.ironShadow();
    for (const part of ["left", "right", "frame"] as const) {
      const pivot = part === "left" ? -hinge : part === "right" ? hinge : 0;
      const mesh = new T.Mesh(geometry[part], iron);
      mesh.position.x = -pivot;
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = depth;
      const group = new T.Group();
      group.position.x = pivot;
      group.add(mesh);
      this.scene.add(group);
      this.leaves[part] = group;
    }
    for (const member of members) {
      const steps = Math.ceil(member.curve.getLength() / 0.09);
      for (let i = 0; i <= steps; i++) {
        const point = member.curve.getPointAt(i / steps);
        this.samples.push({ x: point.x, y: point.y, at: member.start + (i / steps) * member.dur });
      }
    }
  }

  private buildYard(surface: Awaited<ReturnType<typeof surfaces>>) {
    const material = createMaterials({
      ...surface,
      grass: tiled(surface.grass, 18, 14),
      paving: tiled(surface.paving, 2.2, 10),
    });
    const flat = (width: number, depth: number, skin: T.Material, y: number, z: number) => {
      const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), skin);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(0, y, z);
      mesh.receiveShadow = true;
      return mesh;
    };
    const yard = new T.Group();
    yard.add(flat(44, 34, material.grass, -0.012, -5), flat(5.7, 26, material.paving, 0, -1));

    for (const side of [-1, 1]) {
      yard.add(
        block(0.52, 2.3, 0.52, material.stone, side * 2.48, 0, 0),
        block(0.68, 0.11, 0.68, material.cap, side * 2.48, 2.3),
        block(3.9, 0.6, 0.34, material.stone, side * 4.69, 0, 0),
        block(3.96, 0.08, 0.42, material.cap, side * 4.69, 0.6),
        block(0.46, 1.75, 0.46, material.stone, side * 6.86, 0, 0),
        block(0.6, 0.1, 0.6, material.cap, side * 6.86, 1.75),
      );
      const lamp = lantern(material);
      lamp.scale.setScalar(1.25);
      lamp.position.set(side * 2.48, 2.41, 0);
      const light = new T.PointLight("#ffab5c", 3.2, 5.5, 1.7);
      light.position.set(side * 2.48, 2.62, 0.4);
      this.lamps.push(light);
      yard.add(lamp, light);
    }

    this.windows = [material.glass];
    const home = house(material);
    home.scale.setScalar(1.12);
    home.position.set(0.65, 0, -10);
    yard.add(home);
    for (const [x, z, height, seed] of [
      [-4.6, -7.5, 4.2, 1],
      [-5.6, -6, 3.2, 2],
      [5.3, -8, 4.6, 3],
      [6.4, -5.5, 3.1, 4],
      [-8.5, -3.5, 3.6, 5],
    ]) {
      const tree = cypress(material, height, seed);
      tree.position.set(x, 0, z);
      yard.add(tree);
    }
    for (const [x, z, seed] of [
      [3.9, -3.4, 6],
      [-4, -3.1, 8],
    ]) {
      const tree = olive(material, seed);
      tree.position.set(x, 0, z);
      yard.add(tree);
    }
    for (const x of [-1.55, 0.6]) {
      const clay = pot(material);
      clay.position.set(x, 0, -7.9);
      yard.add(clay);
    }
    // Low lamps lining the drive.
    for (const z of [-2.6, -5.4])
      for (const x of [-2.6, 2.6]) {
        const glow = glowSprite(0.7, "#ff9a3c");
        glow.position.set(x, 0.42, z);
        yard.add(block(0.07, 0.38, 0.07, material.iron, x, 0, z), block(0.09, 0.08, 0.09, material.lamp, x, 0.38, z), glow);
      }
    this.scene.add(yard);
  }

  /** Blacked forged steel that appears along its length, glowing where it is new or touched. */
  private iron(hammered: { normalMap: T.Texture; roughnessMap?: T.Texture }) {
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.85,
      roughness: 0.56,
      normalMap: hammered.normalMap,
      normalScale: new T.Vector2(0.55, 0.55),
      roughnessMap: hammered.roughnessMap ?? null,
      envMapIntensity: 1.25,
      fog: false,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", growVertex.head)
        .replace("#include <begin_vertex>", growVertex.body);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          uniform float uT, uGlow, uTime, uPointerHeat, uStrikeAge;
          uniform vec3 uPointer, uStrike;
          varying float vAlong;
          varying vec2 vBirth;
          varying vec3 vPlace;
          ${heatShader}`,
        )
        .replace(
          "#include <color_fragment>",
          /* glsl */ `#include <color_fragment>
          float born = vBirth.x + vAlong * vBirth.y;
          if (uT <= born) discard;
          float age = uT - born;
          float heat = exp(-age * 15.0) * uGlow;
          // A slow breath of heat left in the newest work.
          heat += exp(-age * 3.5) * 0.3 * (0.8 + 0.2 * sin(uTime * 2.3 + vPlace.x * 4.0 + vPlace.y * 3.0));
          vec2 touch = vPlace.xy - uPointer.xy;
          heat += exp(-dot(touch, touch) * 13.0) * uPointerHeat * 0.78;
          float ring = distance(vPlace.xy, uStrike.xy) - uStrikeAge * 2.6;
          heat += exp(-ring * ring * 60.0) * exp(-uStrikeAge * 2.2);
          heat = clamp(heat, 0.0, 1.0);
          diffuseColor.rgb *= 1.0 - heat * 0.85;`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          /* glsl */ `#include <emissivemap_fragment>
          totalEmissiveRadiance += hot(heat);`,
        );
    };
    material.customProgramCacheKey = () => "forged-iron";
    return material;
  }

  /** Only what has been forged casts a shadow. */
  private ironShadow() {
    const material = new T.MeshDepthMaterial();
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", growVertex.head)
        .replace("#include <begin_vertex>", growVertex.body);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          uniform float uT;
          varying float vAlong;
          varying vec2 vBirth;`,
        )
        .replace(
          "#include <clipping_planes_fragment>",
          /* glsl */ `#include <clipping_planes_fragment>
          if (uT <= vBirth.x + vAlong * vBirth.y) discard;`,
        );
    };
    material.customProgramCacheKey = () => "forged-shadow";
    return material;
  }

  private createEmbers() {
    const seed = new Float32Array(emberCount * 3);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(new Float32Array(emberCount * 3), 3));
    geometry.setAttribute("seed", new T.BufferAttribute(seed, 3));
    const points = new T.Points(
      geometry,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { ...this.uniforms, uSize: { value: 800 } },
        vertexShader: /* glsl */ `
          attribute vec3 seed;
          uniform float uTime, uSize;
          varying float vAlpha;
          void main() {
            float life = fract(seed.y + uTime * (0.025 + seed.x * 0.055));
            vec3 p = vec3((seed.x - 0.5) * 8.0, life * 3.8, (seed.z - 0.5) * 3.0 + 0.2);
            p.x += sin(uTime * 0.7 + seed.z * 30.0 + life * 7.0) * 0.22;
            vec4 view = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * view;
            gl_PointSize = uSize * (0.003 + seed.z * 0.006) / max(0.8, -view.z);
            vAlpha = (1.0 - life) * smoothstep(0.0, 0.08, life) * smoothstep(0.4, 1.5, -view.z)
              * (0.55 + 0.45 * sin(uTime * 6.0 + seed.x * 40.0));
          }`,
        fragmentShader: /* glsl */ `
          varying float vAlpha;
          void main() {
            float soft = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
            gl_FragColor = vec4(vec3(2.4, 0.75, 0.14) * soft, soft * vAlpha);
          }`,
      }),
    );
    points.frustumCulled = false;
    return points;
  }

  /** Where a screen point (-1 → 1) falls on the plane of the closed gate. */
  private onGate(at: T.Vector2) {
    this.raycaster.setFromCamera(at, this.camera);
    return this.raycaster.ray.intersectPlane(this.plane, this.hitPoint);
  }

  /** The pointer rests or moves over the scene. */
  point(x: number, y: number, on: boolean) {
    this.pointerAt.set(x, y);
    this.pointerWant = on ? 1 : 0;
  }

  /** A hammer blow. Applied on the next frame, when the camera is current. */
  strike(x: number, y: number) {
    this.struckAt = new T.Vector2(x, y);
  }

  /** Everything the GPU needs is built and uploaded before the first visible frame. */
  async prepare(width: number, height: number) {
    this.resize(width, height);
    this.photo.visible = true;
    await this.pipeline.compile();
    this.scene.traverse((item) => {
      if (!(item instanceof T.Mesh)) return;
      for (const material of [item.material].flat() as T.MeshStandardMaterial[])
        for (const texture of [material.map, material.normalMap, material.roughnessMap])
          if (texture) this.renderer.initTexture(texture);
    });
    this.renderer.initTexture(this.photo.material.uniforms.map.value!);
    this.renderer.shadowMap.needsUpdate = true;
    this.pipeline.render();
  }

  resize(width: number, height: number) {
    this.pipeline.setSize(width, height);
    this.aspect = width / height;
    this.height = height;
  }

  render({ progress, time: now, dt, x, y }: SceneFrame) {
    const time = now - (this.since ??= now);
    const camera = this.camera,
      u = this.uniforms;
    const wide = this.aspect > 1.05;

    // The gate forges itself on arrival; scrolling finishes and then cools it.
    const intro = (1 - Math.pow(1 - clamp(time / 4.6, 0, 1), 2.2)) * 0.68;
    const forged = intro + smoothstep(progress, 0.01, 0.34) * (1.32 - intro);
    const change = Math.abs(forged - this.last);
    this.last = forged;
    this.activity += (clamp((change / Math.max(dt, 0.001)) * 5, 0, 1) - this.activity) * (1 - Math.exp(-dt * 3));
    u.uT.value = forged;
    u.uGlow.value = 0.5 + this.activity * 0.5;
    u.uTime.value = time;

    const centred = smootherstep(progress, 0.06, 0.34),
      open = smootherstep(progress, 0.46, 0.72),
      through = smootherstep(progress, 0.6, 0.93),
      arrival = smootherstep(time, 0, 4.4);
    const closed = open < 0.02;

    if (this.leaves.left) this.leaves.left.rotation.y = open * 1.92;
    if (this.leaves.right) this.leaves.right.rotation.y = -open * 1.92;
    // Shadows are redrawn only while the iron is changing shape.
    if (change > 0.00002 || Math.abs(open - this.lastOpen) > 0.00002) this.renderer.shadowMap.needsUpdate = true;
    this.lastOpen = open;

    // Fit the whole gate, then keep clear of the headline.
    camera.aspect = this.aspect;
    camera.fov = lerp(wide ? 40 : 52, 52, through);
    const tan = Math.tan(degToRad((wide ? 40 : 52) / 2));
    const fit = (across: number, down: number) => Math.max(2.3 / (tan * this.aspect * across), 1.65 / (tan * down));
    const near = wide ? fit(0.53, 0.72) : fit(1.02, 0.5);
    const far = wide ? fit(0.7, 0.68) : fit(1.02, 0.5);
    const distance = lerp(lerp(near, far, centred), -1.1, through);
    const yaw =
      lerp(-0.55, wide ? -0.2 : -0.12, arrival) * (1 - centred) +
      Math.sin(centred * Math.PI) * 0.34 +
      (x * 0.09 + Math.sin(time * 0.25) * 0.025) * (1 - through);
    this.shake *= Math.exp(-dt * 9);
    const jolt = Math.sin(time * 90) * this.shake;
    const reach = Math.max(distance, 0);
    camera.position.set(Math.sin(yaw) * reach + jolt, 1.55 - y * 0.12 * (1 - through) + jolt, Math.cos(yaw) * distance);
    camera.rotation.set(0, yaw, 0);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = wide ? -0.41 * (1 - centred) : 0;
    camera.projectionMatrix.elements[9] = (wide ? -0.02 : -0.19) * (1 - through);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    this.sky.position.copy(camera.position);

    // The house is dark while the gate is in the fire; its lights come on as the iron cools.
    const lit = smoothstep(progress, 0.12, 0.4);
    for (const glass of this.windows) glass.emissiveIntensity = 0.1 + lit * 0.95;
    for (const lamp of this.lamps) lamp.intensity = 0.9 + lit * 2.4;
    this.key.intensity = 0.7 + lit * 0.9;

    // Through the doorway a real photograph opens outwards, rimmed in ember light.
    const shown = smoothstep(progress, 0.74, 0.88);
    this.photo.visible = shown > 0.001;
    this.photo.material.uniforms.uOpen.value = shown;
    this.photo.material.uniforms.uAspect.value = this.aspect;
    const view = 2 * Math.tan(degToRad(camera.fov / 2)) * (camera.position.z - this.photo.position.z);
    const slack = 1.08 + Math.abs(camera.projectionMatrix.elements[9]) + Math.abs(camera.projectionMatrix.elements[8]);
    const cover = Math.max(view, (view * this.aspect) / this.photoRatio) * slack;
    this.photo.scale.set(cover * this.photoRatio, cover, 1);
    // Straight ahead of the camera, however it is turned.
    this.photo.position.x = camera.position.x - Math.tan(yaw) * (camera.position.z - this.photo.position.z);
    this.photo.position.y = camera.position.y;

    // Heat under the pointer, and sparks where it brushes the iron.
    const at = closed ? this.onGate(this.pointerAt) : null;
    if (at && this.pointerWant) u.uPointer.value.lerp(at, 1 - Math.exp(-dt * 20));
    u.uPointerHeat.value +=
      ((at ? this.pointerWant : 0) - u.uPointerHeat.value) * (1 - Math.exp(-dt * (this.pointerWant ? 9 : 2.5)));
    if (at && this.pointerWant) {
      const touched = this.samples.find((s) => s.at < forged && (s.x - at.x) ** 2 + (s.y - at.y) ** 2 < 0.0035);
      if (touched && Math.random() < dt * 34) this.sparks.add(touched.x, touched.y, 0.06, 1.1, 0.6);
    }
    u.uStrikeAge.value += dt;
    if (this.struckAt) {
      const hit = closed ? this.onGate(this.struckAt) : null;
      if (hit) {
        u.uStrike.value.copy(hit);
        u.uStrikeAge.value = 0;
        this.shake = 0.018;
        for (let i = 0; i < 140; i++) this.sparks.add(hit.x, hit.y, 0.08, 3.4, 1.2);
      }
      this.struckAt = null;
    }

    // Sparks fly from every bar that is being drawn out at this moment.
    for (const member of this.members) {
      const p = (forged - member.start) / member.dur;
      if (p <= 0 || p >= 1) continue;
      if (Math.random() < dt * (0.35 + this.activity * 8)) {
        member.curve.getPointAt(p, this.tip);
        this.sparks.add(this.tip.x, this.tip.y, this.tip.z, 1.3, 0.55);
      }
    }
    this.sparks.update(dt);

    // Hot metal throws its light on the stones.
    this.forgeLight.intensity = this.activity * 9 + (1 - smoothstep(progress, 0.1, 0.34)) * 1.6;
    const flash = Math.exp(-u.uStrikeAge.value * 7) * 26,
      touch = u.uPointerHeat.value * 2.2;
    const source = flash > touch ? u.uStrike.value : u.uPointer.value;
    this.touchLight.position.set(source.x, source.y, 0.45);
    this.touchLight.intensity = Math.max(flash, touch);

    (this.embers.material as T.ShaderMaterial).uniforms.uSize.value = this.height;
    const grade = this.pipeline.uniforms;
    this.heart.set(0, 0.5, -0.6).project(camera);
    grade.center.value.set(this.heart.x * 0.5 + 0.5, this.heart.y * 0.5 + 0.5);
    grade.glow.value = (0.04 + this.activity * 0.07) * (1 - shown);
    grade.time.value = time;
    grade.vignette.value = 0.5 - shown * 0.18;
    grade.grain.value = 0.03;
    this.pipeline.render();
  }

  dispose() {
    disposeMeshes(this.scene);
    this.photo.material.uniforms.map.value?.dispose();
    this.environment.dispose();
    this.pipeline.dispose();
    releaseRenderer(this.renderer);
  }
}
