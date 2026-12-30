// Flying scale off hot steel: short bright streaks that fall, bounce and die.
import * as T from "three";

const count = 900;

export class Sparks {
  readonly mesh: T.Mesh;
  private head = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  private tail = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  private heat = new T.InstancedBufferAttribute(new Float32Array(count), 1).setUsage(T.DynamicDrawUsage);
  private state = new Float32Array(count * 8); // x y z vx vy vz life span
  private next = 0;

  constructor() {
    const geometry = new T.InstancedBufferGeometry();
    // x runs from head to tail, y across the streak.
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3),
    );
    geometry.setAttribute("head", this.head);
    geometry.setAttribute("tail", this.tail);
    geometry.setAttribute("heat", this.heat);
    geometry.instanceCount = count;
    this.mesh = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        vertexShader: /* glsl */ `
          attribute vec3 head, tail;
          attribute float heat;
          varying vec2 vAt;
          varying float vHeat;
          void main() {
            vec4 a = modelViewMatrix * vec4(head, 1.0);
            vec4 b = modelViewMatrix * vec4(tail, 1.0);
            vec2 run = b.xy - a.xy;
            vec2 dir = length(run) > 0.00001 ? normalize(run) : vec2(0.0, -1.0);
            vec2 side = vec2(-dir.y, dir.x);
            float width = 0.0065 * (0.45 + heat * 0.55);
            vec4 p = mix(a, b, position.x);
            p.xy += side * position.y * width + dir * (position.x * 2.0 - 1.0) * width;
            vAt = position.xy;
            vHeat = heat;
            gl_Position = heat > 0.0 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec2 vAt;
          varying float vHeat;
          void main() {
            float soft = (1.0 - vAt.y * vAt.y) * (1.0 - vAt.x * 0.85);
            vec3 color = mix(vec3(1.6, 0.22, 0.01), vec3(5.0, 2.6, 0.8), vHeat * (1.0 - vAt.x));
            gl_FragColor = vec4(color * soft, soft * min(1.0, vHeat * 1.8));
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  add(x: number, y: number, z: number, speed: number, life: number) {
    const i = this.next++ % count;
    const angle = Math.random() * Math.PI * 2,
      force = speed * (0.25 + Math.random() * 0.75);
    this.state.set(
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

  update(dt: number) {
    const s = this.state,
      head = this.head.array as Float32Array,
      tail = this.tail.array as Float32Array,
      heat = this.heat.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const o = i * 8,
        p = i * 3;
      if (s[o + 6] <= 0) {
        heat[i] = 0;
        continue;
      }
      s[o + 6] -= dt;
      s[o + 4] -= 4.6 * dt;
      s[o] += s[o + 3] * dt;
      s[o + 1] += s[o + 4] * dt;
      s[o + 2] += s[o + 5] * dt;
      if (s[o + 1] < 0.01) {
        s[o + 1] = 0.01;
        s[o + 4] *= -0.38;
        s[o + 3] *= 0.7;
        s[o + 5] *= 0.7;
      }
      for (let k = 0; k < 3; k++) {
        head[p + k] = s[o + k];
        tail[p + k] = s[o + k] - s[o + 3 + k] * 0.04;
      }
      heat[i] = Math.max(0, Math.min(1, (s[o + 6] / s[o + 7]) * 1.5));
    }
    this.head.needsUpdate = this.tail.needsUpdate = this.heat.needsUpdate = true;
  }
}
