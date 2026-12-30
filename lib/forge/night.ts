// The evening around the gate: sky and hills, and the light that iron reflects.
import * as T from "three";

export const horizon = new T.Color("#1b1715");

/** A dome that stays centred on the camera: dusk gradient, stars and coastal hills. */
export function sky() {
  const dome = new T.Mesh(
    new T.SphereGeometry(30, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { uHorizon: { value: horizon } },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uHorizon;
        varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(float x) {
          float i = floor(x), f = fract(x);
          return mix(hash(vec2(i, 1.0)), hash(vec2(i + 1.0, 1.0)), f * f * (3.0 - 2.0 * f));
        }
        void main() {
          vec3 d = normalize(vDir);
          float up = max(d.y, 0.0);
          vec3 color = mix(uHorizon, vec3(0.012, 0.017, 0.034), smoothstep(0.0, 0.42, up));
          // The last of the sunset, low and to one side.
          color += vec3(0.11, 0.04, 0.012) * exp(-up * 11.0) * (0.45 + 0.55 * smoothstep(-0.4, 0.9, d.x));
          vec2 field = vec2(atan(d.x, d.z) * 90.0, d.y * 90.0);
          vec2 cell = floor(field);
          vec2 off = fract(field) - 0.3 - 0.4 * vec2(hash(cell + 3.0), hash(cell + 5.0));
          float star = step(0.985, hash(cell)) * smoothstep(0.13, 0.02, length(off));
          color += vec3(0.7, 0.76, 0.9) * star * (0.3 + 0.7 * hash(cell + 7.0)) * smoothstep(0.08, 0.35, up);
          float a = atan(d.x, d.z);
          float far = 0.055 + noise(a * 5.0) * 0.07 + noise(a * 17.0) * 0.018;
          float near = 0.018 + noise(a * 9.0 + 40.0) * 0.045 + noise(a * 31.0) * 0.008;
          color = mix(color, vec3(0.016, 0.018, 0.027), 1.0 - smoothstep(far - 0.002, far + 0.002, d.y));
          color = mix(color, vec3(0.008, 0.009, 0.011), 1.0 - smoothstep(near - 0.002, near + 0.002, d.y));
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  return dome;
}

/** Reflections for metal: a forge glow below, a long soft window above, cool sky behind. */
export function workshopLight(renderer: T.WebGLRenderer) {
  const room = new T.Scene();
  const panel = (color: string, strength: number, width: number, height: number, x: number, y: number, z: number) => {
    const mesh = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(strength), side: T.DoubleSide }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  room.background = new T.Color("#101216");
  panel("#ffd7ac", 3.2, 7, 1.1, -1, 4.5, 4);
  panel("#ff7a2a", 2.4, 5, 1.4, 1, -2.4, 3.5);
  panel("#8fb4ea", 2.8, 2.2, 5, 5, 1.5, -2.5);
  panel("#9fb0c8", 1.1, 3, 4, -5, 1.2, 0.5);
  panel("#ffffff", 4, 0.5, 3.5, -3, 1.6, 4.5);
  const pmrem = new T.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.03);
  pmrem.dispose();
  room.traverse((item) => {
    if (item instanceof T.Mesh) {
      item.geometry.dispose();
      (item.material as T.Material).dispose();
    }
  });
  return target;
}
