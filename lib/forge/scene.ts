// The opening scene: a gate forged out of glowing iron, which answers the
// pointer, cools, swings open and lets the camera through to a real photograph.
import * as T from "three";
import type { LiveScene, SceneFrame } from "../use-scene";
import { forgeGate, type Member, type Part } from "./gate";
import { createPipeline, createRenderer, disposeMeshes, environmentMap, loadTexture, releaseRenderer } from "./kit";

const { clamp, lerp, smoothstep, smootherstep, degToRad } = T.MathUtils;

const sparkCount = 900;
const emberCount = 260;
const hinge = 2.02;

/** Colours of hot steel, from dull red to nearly white. Above 1 they bloom. */
const heatShader = /* glsl */ `
  vec3 hot(float h) {
    vec3 c = mix(vec3(0.0), vec3(0.42, 0.025, 0.0), smoothstep(0.02, 0.34, h));
    c = mix(c, vec3(1.7, 0.36, 0.015), smoothstep(0.34, 0.66, h));
    return mix(c, vec3(3.4, 2.0, 0.75), smoothstep(0.66, 1.0, h));
  }`;

export class ForgeScene implements LiveScene {
  private renderer = createRenderer(false);
  readonly canvas = this.renderer.domElement;
  readonly ready: Promise<unknown>;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(40, 1, 0.05, 60);
  private environment = environmentMap(this.renderer);
  private pipeline = createPipeline(this.renderer, this.scene, this.camera, {
    strength: 0.72,
    radius: 0.55,
    threshold: 0.88,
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
  private members: Member[];
  private leaves: Record<Part, T.Group[]> = { left: [], right: [], frame: [] };
  private samples: { x: number; y: number; at: number }[] = [];
  private photo = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, color: "#b9b4ac" }),
  );
  private photoRatio = 4 / 3;

  private sparkPosition = new Float32Array(sparkCount * 6);
  private sparkColor = new Float32Array(sparkCount * 6);
  private sparkState = new Float32Array(sparkCount * 8); // x y z vx vy vz life span
  private nextSpark = 0;
  private sparks: T.LineSegments;
  private embers: T.Points;

  private aspect = 1;
  private height = 1;
  private since: number | null = null;
  private activity = 1;
  private last = 0;
  private pointerWant = 0;
  private pointerAt = new T.Vector2(9, 9);
  private struckAt: T.Vector2 | null = null;
  private shake = 0;
  private closed = true;
  private raycaster = new T.Raycaster();
  private plane = new T.Plane(new T.Vector3(0, 0, 1), 0);

  constructor() {
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = false;
    this.scene.background = new T.Color("#090a09");
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 1.05;

    const key = new T.DirectionalLight("#ffe3c2", 3.6);
    key.position.set(-3, 4, 4);
    const rim = new T.DirectionalLight("#8fb2dd", 4.2);
    rim.position.set(4, 2.5, -3);
    const fire = new T.PointLight("#ff6a1d", 7, 7, 1.6);
    fire.position.set(0, 0.15, 1.1);
    this.scene.add(key, rim, fire, new T.HemisphereLight("#d9d3c8", "#1a0f08", 0.45));

    const { members, geometry } = forgeGate();
    this.members = members;

    const solid = this.iron(1);
    const mirrored = this.iron(0.2);
    for (const part of ["left", "right", "frame"] as const) {
      const pivot = part === "left" ? -hinge : part === "right" ? hinge : 0;
      // The second copy, upside down, is the reflection in the workshop floor.
      for (const [material, flip] of [
        [solid, 1],
        [mirrored, -1],
      ] as const) {
        const mesh = new T.Mesh(geometry[part], material);
        mesh.position.x = -pivot;
        mesh.frustumCulled = false;
        const group = new T.Group();
        group.position.x = pivot;
        group.scale.y = flip;
        group.add(mesh);
        this.scene.add(group);
        this.leaves[part].push(group);
      }
    }

    for (const member of members) {
      const steps = Math.ceil(member.curve.getLength() / 0.09);
      for (let i = 0; i <= steps; i++) {
        const point = member.curve.getPointAt(i / steps);
        this.samples.push({ x: point.x, y: point.y, at: member.start + (i / steps) * member.dur });
      }
    }

    // Light pooled on the floor under the gate.
    const floor = new T.Mesh(
      new T.PlaneGeometry(14, 7),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: this.uniforms,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime, uGlow;
          varying vec2 vUv;
          void main() {
            vec2 d = (vUv - 0.5) * vec2(2.0, 2.6);
            float pool = exp(-dot(d, d) * 3.2);
            float flicker = 0.9 + 0.1 * sin(uTime * 7.0) * sin(uTime * 3.1);
            gl_FragColor = vec4(vec3(0.16, 0.052, 0.012) * pool * flicker * (0.55 + uGlow * 0.45), 1.0);
          }`,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.renderOrder = -1;

    const sparks = new T.BufferGeometry();
    sparks.setAttribute("position", new T.BufferAttribute(this.sparkPosition, 3).setUsage(T.DynamicDrawUsage));
    sparks.setAttribute("color", new T.BufferAttribute(this.sparkColor, 3).setUsage(T.DynamicDrawUsage));
    this.sparks = new T.LineSegments(
      sparks,
      new T.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
    );
    this.sparks.frustumCulled = false;
    this.embers = this.createEmbers();

    this.photo.position.z = -7;
    this.photo.renderOrder = -2;
    this.photo.visible = false;
    this.scene.add(floor, this.sparks, this.embers, this.photo);

    this.ready = loadTexture("/hero/01.webp").then((texture) => {
      texture.anisotropy = 8;
      const image = texture.image as { width: number; height: number };
      this.photoRatio = image.width / image.height;
      this.photo.material.map = texture;
      this.photo.material.needsUpdate = true;
    });
  }

  /** Dark forged steel that appears along its length, glowing where it is new or touched. */
  private iron(fade: number) {
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.82,
      roughness: 0.33,
      transparent: fade < 1,
      depthWrite: fade >= 1,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms, { uFade: { value: fade } });
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          attribute float along;
          attribute vec2 birth;
          uniform vec3 uStrike;
          uniform float uStrikeAge;
          varying float vAlong;
          varying vec2 vBirth;
          varying vec3 vPlace;
          varying float vHeight;`,
        )
        .replace(
          "#include <begin_vertex>",
          /* glsl */ `#include <begin_vertex>
          vAlong = along;
          vBirth = birth;
          // The gate as it stands closed, whichever way it has swung since.
          vPlace = position;
          // Struck iron rings.
          float away = distance(position.xy, uStrike.xy);
          transformed.z += sin(away * 17.0 - uStrikeAge * 34.0) * 0.022 * exp(-uStrikeAge * 4.0) * exp(-away * 1.3);`,
        )
        .replace(
          "#include <project_vertex>",
          /* glsl */ `#include <project_vertex>
          vHeight = (modelMatrix * vec4(transformed, 1.0)).y;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          /* glsl */ `#include <common>
          uniform float uT, uGlow, uTime, uPointerHeat, uStrikeAge, uFade;
          uniform vec3 uPointer, uStrike;
          varying float vAlong;
          varying vec2 vBirth;
          varying vec3 vPlace;
          varying float vHeight;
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
          heat += exp(-dot(touch, touch) * 13.0) * uPointerHeat * 0.82;
          float ring = distance(vPlace.xy, uStrike.xy) - uStrikeAge * 2.6;
          heat += exp(-ring * ring * 60.0) * exp(-uStrikeAge * 2.2);
          heat = clamp(heat, 0.0, 1.0);
          diffuseColor.rgb *= 1.0 - heat * 0.85;`,
        )
        .replace(
          "#include <emissivemap_fragment>",
          /* glsl */ `#include <emissivemap_fragment>
          totalEmissiveRadiance += hot(heat);`,
        )
        .replace(
          "#include <dithering_fragment>",
          /* glsl */ `#include <dithering_fragment>
          if (uFade < 1.0) gl_FragColor.a = uFade * exp(vHeight * 2.1);`,
        );
    };
    material.customProgramCacheKey = () => "forged-iron";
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
            vec3 p = vec3((seed.x - 0.5) * 9.0, life * 4.2, (seed.z - 0.5) * 4.0 - 0.3);
            p.x += sin(uTime * 0.7 + seed.z * 30.0 + life * 7.0) * 0.22;
            vec4 view = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * view;
            gl_PointSize = uSize * (0.004 + seed.z * 0.008) / max(0.8, -view.z);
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

  private spark(x: number, y: number, z: number, speed: number, life: number) {
    const i = this.nextSpark++ % sparkCount;
    const angle = Math.random() * Math.PI * 2,
      force = speed * (0.25 + Math.random() * 0.75);
    this.sparkState.set(
      [
        x,
        y,
        z,
        Math.cos(angle) * force,
        Math.sin(angle) * force + speed * 0.35,
        (Math.random() - 0.3) * force,
        life * (0.4 + Math.random() * 0.6),
        life,
      ],
      i * 8,
    );
  }

  private updateSparks(dt: number) {
    const s = this.sparkState;
    for (let i = 0; i < sparkCount; i++) {
      const o = i * 8,
        p = i * 6;
      if (s[o + 6] <= 0) {
        this.sparkColor.fill(0, p, p + 6);
        continue;
      }
      s[o + 6] -= dt;
      s[o + 4] -= 4.6 * dt;
      s[o] += s[o + 3] * dt;
      s[o + 1] += s[o + 4] * dt;
      s[o + 2] += s[o + 5] * dt;
      if (s[o + 1] < 0) {
        s[o + 1] = 0;
        s[o + 4] *= -0.38;
        s[o + 3] *= 0.7;
      }
      const f = clamp((s[o + 6] / s[o + 7]) * 1.6, 0, 1);
      for (let k = 0; k < 3; k++) {
        this.sparkPosition[p + k] = s[o + k];
        this.sparkPosition[p + 3 + k] = s[o + k] - s[o + 3 + k] * 0.035;
      }
      this.sparkColor.set([4 * f, 2.1 * f * f, 0.6 * f * f, 0.7 * f, 0.14 * f, 0], p);
    }
    this.sparks.geometry.getAttribute("position").needsUpdate = true;
    this.sparks.geometry.getAttribute("color").needsUpdate = true;
  }

  /** Where a screen point (-1 → 1) falls on the plane of the closed gate. */
  private onGate(x: number, y: number) {
    this.raycaster.setFromCamera(new T.Vector2(x, y), this.camera);
    return this.raycaster.ray.intersectPlane(this.plane, new T.Vector3());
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

  async prepare(width: number, height: number) {
    this.resize(width, height);
    await this.pipeline.compile();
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
    const speed = Math.abs(forged - this.last) / Math.max(dt, 0.001);
    this.last = forged;
    this.activity += (clamp(speed * 5, 0, 1) - this.activity) * (1 - Math.exp(-dt * 3));
    u.uT.value = forged;
    u.uGlow.value = 0.5 + this.activity * 0.5;
    u.uTime.value = time;

    const centred = smootherstep(progress, 0.06, 0.34),
      open = smootherstep(progress, 0.46, 0.72),
      through = smootherstep(progress, 0.6, 0.93),
      arrival = smootherstep(time, 0, 4.4);
    this.closed = open < 0.02;

    for (const [part, turn] of [
      ["left", 1],
      ["right", -1],
    ] as const)
      for (const group of this.leaves[part]) group.rotation.y = turn * open * 1.92;

    // Fit the whole gate, then keep clear of the headline.
    camera.aspect = this.aspect;
    camera.fov = lerp(wide ? 40 : 52, 52, through);
    const tan = Math.tan(degToRad((wide ? 40 : 52) / 2));
    const fit = (across: number, down: number) => Math.max(2.3 / (tan * this.aspect * across), 1.65 / (tan * down));
    const near = wide ? fit(0.55, 0.74) : fit(0.97, 0.52);
    const far = wide ? fit(0.76, 0.7) : fit(0.97, 0.52);
    const distance = lerp(lerp(near, far, centred), -1.1, through);
    const yaw =
      lerp(-0.55, wide ? -0.2 : -0.12, arrival) * (1 - centred) +
      Math.sin(centred * Math.PI) * 0.34 +
      (x * 0.09 + Math.sin(time * 0.25) * 0.025) * (1 - through);
    this.shake *= Math.exp(-dt * 9);
    const jolt = Math.sin(time * 90) * this.shake;
    const reach = Math.max(distance, 0);
    camera.position.set(Math.sin(yaw) * reach + jolt, 1.5 - y * 0.1 * (1 - through) + jolt, Math.cos(yaw) * distance);
    camera.rotation.set(0, yaw, 0);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = wide ? -0.41 * (1 - centred) : 0;
    camera.projectionMatrix.elements[9] = (wide ? -0.02 : -0.31) * (1 - through);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();

    // A real photograph waits behind the gate, sized to fill the view on arrival.
    const shown = smoothstep(progress, 0.5, 0.76);
    this.photo.visible = shown > 0.001;
    this.photo.material.opacity = shown;
    const view = 2 * Math.tan(degToRad(camera.fov / 2)) * (camera.position.z - this.photo.position.z);
    const slack = 1.08 + Math.abs(camera.projectionMatrix.elements[9]) + Math.abs(camera.projectionMatrix.elements[8]);
    const cover = Math.max(view, (view * this.aspect) / this.photoRatio) * slack;
    this.photo.scale.set(cover * this.photoRatio, cover, 1);
    // Straight ahead of the camera, however it is turned.
    this.photo.position.x = camera.position.x - Math.tan(yaw) * (camera.position.z - this.photo.position.z);
    this.photo.position.y = camera.position.y;

    // Heat under the pointer, and sparks where it brushes the iron.
    const at = this.closed ? this.onGate(this.pointerAt.x, this.pointerAt.y) : null;
    if (at && this.pointerWant) u.uPointer.value.lerp(at, 1 - Math.exp(-dt * 20));
    u.uPointerHeat.value +=
      ((at ? this.pointerWant : 0) - u.uPointerHeat.value) * (1 - Math.exp(-dt * (this.pointerWant ? 9 : 2.5)));
    if (at && this.pointerWant) {
      const touched = this.samples.find(
        (s) => s.at < forged && (s.x - at.x) ** 2 + (s.y - at.y) ** 2 < 0.0035,
      );
      if (touched && Math.random() < dt * 34) this.spark(touched.x, touched.y, 0.06, 1.1, 0.6);
    }
    u.uStrikeAge.value += dt;
    if (this.struckAt) {
      const hit = this.closed ? this.onGate(this.struckAt.x, this.struckAt.y) : null;
      if (hit) {
        u.uStrike.value.copy(hit);
        u.uStrikeAge.value = 0;
        this.shake = 0.018;
        for (let i = 0; i < 130; i++) this.spark(hit.x, hit.y, 0.08, 3.4, 1.15);
      }
      this.struckAt = null;
    }

    // Sparks fly from every bar that is being drawn out at this moment.
    for (const member of this.members) {
      const p = (forged - member.start) / member.dur;
      if (p <= 0 || p >= 1) continue;
      if (Math.random() < dt * (0.35 + this.activity * 9)) {
        const tip = member.curve.getPointAt(p);
        this.spark(tip.x, tip.y, tip.z, 1.3, 0.55);
      }
    }
    this.updateSparks(dt);

    (this.embers.material as T.ShaderMaterial).uniforms.uSize.value = this.height;
    const grade = this.pipeline.uniforms;
    const heart = new T.Vector3(0, 0.5, -0.6).project(camera);
    grade.center.value.set(heart.x * 0.5 + 0.5, heart.y * 0.5 + 0.5);
    grade.glow.value = (0.1 + this.activity * 0.09) * (1 - shown);
    grade.time.value = time;
    grade.vignette.value = 0.5 - shown * 0.18;
    grade.grain.value = 0.035;
    this.pipeline.render();
  }

  dispose() {
    disposeMeshes(this.scene);
    this.photo.material.map?.dispose();
    this.environment.dispose();
    this.pipeline.dispose();
    releaseRenderer(this.renderer);
  }
}
