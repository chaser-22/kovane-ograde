import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

export function createRenderer(alpha: boolean) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.NeutralToneMapping;
  return renderer;
}

export function environmentMap(renderer: T.WebGLRenderer) {
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.04);
  pmrem.dispose();
  room.dispose();
  return target;
}

export async function loadTexture(url: string) {
  const texture = await new T.TextureLoader().loadAsync(url);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

export function releaseRenderer(renderer: T.WebGLRenderer) {
  renderer.dispose();
  renderer.forceContextLoss();
}

export function disposeMeshes(root: T.Object3D) {
  root.traverse((item) => {
    if (item instanceof T.Mesh || item instanceof T.Points || item instanceof T.LineSegments) {
      item.geometry.dispose();
      for (const material of [item.material].flat()) material.dispose();
    }
  });
}

// Final colour grade: warm light through the opening, vignette and fine film grain.
const grade = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    aspect: { value: 1 },
    glow: { value: 0 },
    center: { value: new T.Vector2(0.5, 0.5) },
    vignette: { value: 0.28 },
    grain: { value: 0.03 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time, aspect, glow, vignette, grain;
    uniform vec2 center;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 color = texture2D(tDiffuse, vUv).rgb;
      vec2 d = (vUv - center) * vec2(aspect, 1.0);
      float halo = exp(-dot(d, d) * 5.0) * glow;
      color = 1.0 - (1.0 - color) * (1.0 - vec3(1.0, 0.8, 0.52) * halo * 0.5);
      float edge = smoothstep(0.35, 0.95, length((vUv - 0.5) * vec2(1.05, 0.95)));
      color *= 1.0 - edge * vignette;
      color += (hash(vUv * vec2(1731.0, 977.0) + fract(time * 7.0)) - 0.5) * grain;
      gl_FragColor = vec4(color, 1.0);
    }`,
};

export function createPipeline(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.Camera,
  bloom: { strength: number; radius: number; threshold: number },
) {
  const composer = new EffectComposer(
    renderer,
    new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, samples: 4 }),
  );
  composer.setPixelRatio(1);
  const glow = new UnrealBloomPass(new T.Vector2(1, 1), bloom.strength, bloom.radius, bloom.threshold);
  const output = new OutputPass();
  const finish = new ShaderPass(grade);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(glow);
  composer.addPass(output);
  composer.addPass(finish);
  let width = 0,
    height = 0;
  return {
    uniforms: finish.uniforms as typeof grade.uniforms,
    setSize(w: number, h: number) {
      if (w === width && h === height) return;
      width = w;
      height = h;
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      finish.uniforms.aspect.value = w / h;
    },
    render() {
      composer.render();
    },
    dispose() {
      glow.dispose();
      output.dispose();
      finish.dispose();
      composer.dispose();
    },
  };
}

/** Slow golden motes, animated entirely on the GPU. */
export function createDust(count: number, size: T.Vector3, center: T.Vector3) {
  const position = new Float32Array(count * 3),
    seed = new Float32Array(count);
  let state = 11;
  const random = () => {
    state = (Math.imul(state, 48271) + 12345) >>> 0;
    return state / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    position[i * 3] = center.x + (random() - 0.5) * size.x;
    position[i * 3 + 1] = center.y + (random() - 0.5) * size.y;
    position[i * 3 + 2] = center.z + (random() - 0.5) * size.z;
    seed[i] = random();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(position, 3));
  geometry.setAttribute("seed", new T.BufferAttribute(seed, 1));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { time: { value: 0 }, height: { value: 800 } },
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform float time, height;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float t = time * (0.08 + seed * 0.1) + seed * 60.0;
        p.x += sin(t * 1.3) * 0.22;
        p.y += sin(t * 0.9 + seed * 9.0) * 0.16;
        p.z += cos(t) * 0.18;
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = height * (0.0045 + seed * 0.0065) / max(0.6, -view.z);
        vAlpha = (0.25 + 0.75 * pow(abs(sin(t * 2.1)), 3.0)) * smoothstep(0.35, 1.6, -view.z);
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float soft = smoothstep(1.0, 0.0, d);
        gl_FragColor = vec4(vec3(1.9, 1.35, 0.7) * soft, soft * vAlpha * 0.75);
      }`,
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

/** Grinder sparks drawn as short streaks that fall under gravity. */
export class Sparks {
  readonly object: T.LineSegments;
  private life: Float32Array;
  private point: Float32Array;
  private velocity: Float32Array;
  private position: Float32Array;
  private color: Float32Array;
  private next = 0;

  constructor(private count = 520) {
    this.life = new Float32Array(count);
    this.point = new Float32Array(count * 3);
    this.velocity = new Float32Array(count * 3);
    this.position = new Float32Array(count * 6);
    this.color = new Float32Array(count * 6);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(this.position, 3).setUsage(T.DynamicDrawUsage));
    geometry.setAttribute("color", new T.BufferAttribute(this.color, 3).setUsage(T.DynamicDrawUsage));
    this.object = new T.LineSegments(
      geometry,
      new T.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    this.object.frustumCulled = false;
  }

  emit(x: number, y: number, z: number) {
    const i = this.next;
    this.next = (i + 1) % this.count;
    this.life[i] = 0.35 + Math.random() * 0.6;
    this.point.set([x, y, z], i * 3);
    const speed = 0.4 + Math.random() * 1.5,
      angle = Math.random() * Math.PI * 2;
    this.velocity.set(
      [Math.cos(angle) * speed, Math.sin(angle) * speed * 0.7 + 0.35, 0.25 + Math.random() * 0.9],
      i * 3,
    );
  }

  update(dt: number) {
    for (let i = 0; i < this.count; i++) {
      const o = i * 3;
      this.life[i] = Math.max(0, this.life[i] - dt);
      const heat = Math.min(1, this.life[i] * 2.2);
      if (heat > 0) {
        this.velocity[o + 1] -= 3.6 * dt;
        for (let k = 0; k < 3; k++) this.point[o + k] += this.velocity[o + k] * dt;
      }
      for (let k = 0; k < 3; k++) {
        this.position[i * 6 + k] = this.point[o + k];
        this.position[i * 6 + 3 + k] = this.point[o + k] - this.velocity[o + k] * 0.035;
      }
      this.color.set([6 * heat, 2.8 * heat * heat, 0.8 * heat * heat * heat, 0, 0, 0], i * 6);
    }
    this.object.geometry.attributes.position.needsUpdate = true;
    this.object.geometry.attributes.color.needsUpdate = true;
  }
}
