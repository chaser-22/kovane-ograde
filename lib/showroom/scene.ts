import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { buildIron, studyPart, type Part } from "./forge";
import type { GateDesign } from "../catalog";
import type { Placement, PropertyPhoto } from "../property-photo";

export type CameraView = {
  yaw: number;
  pitch: number;
  open?: number;
  zoom?: number;
  detail?: boolean;
};
const rad = T.MathUtils.degToRad;
const mix = T.MathUtils.lerp;

export class Showroom {
  readonly renderer: T.WebGLRenderer;
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(33, 1, 0.009, 120);
  private sun = new T.DirectionalLight("#fff1d2", 3.1);
  private environment: T.WebGLRenderTarget;
  private floor: T.Mesh;
  private architecture = new T.Group();
  private villaTime = { value: 0 };
  private villaWind = { value: 1 };
  private lastEntranceFrame = "";
  private stone: T.MeshStandardMaterial;
  private shadow = new T.ShadowMaterial({ opacity: 0.32, depthWrite: false });
  private textures: T.Texture[] = [];
  private gate?: ReturnType<typeof buildIron>;
  private design?: GateDesign;
  private study?: ReturnType<typeof studyPart>;
  private dead = false;
  readonly ready: Promise<void>;

  constructor(
    private entrance: boolean,
    invalidate: () => void = () => {},
  ) {
    this.renderer = new T.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    const environment = new RoomEnvironment();
    const pmrem = new T.PMREMGenerator(this.renderer);
    this.environment = pmrem.fromScene(environment, 0.03);
    pmrem.dispose();
    environment.dispose();
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = entrance ? 1.05 : 0.78;
    this.sun.position.set(-4.3, 4.6, 4.1);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.bias = -0.00015;
    this.sun.shadow.normalBias = 0.003;
    this.sun.shadow.radius = 2;
    this.scene.add(
      this.sun,
      this.sun.target,
      new T.HemisphereLight("#fff6e6", "#85715b", entrance ? 1.25 : 0.62),
    );
    this.stone = new T.MeshStandardMaterial({
      color: "#c8bfaa",
      roughness: 0.88,
      metalness: 0.015,
    });
    this.floor = new T.Mesh(
      new T.PlaneGeometry(90, entrance ? 12 : 90),
      this.stone,
    );
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.y = entrance ? -0.04 : -0.003;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor, this.architecture);
    const loader = new T.TextureLoader();
    const load = async (url: string, apply: (texture: T.Texture) => void) => {
      const texture = await loader.loadAsync(url);
      if (this.dead) {
        texture.dispose();
        return;
      }
      this.textures.push(texture);
      texture.colorSpace = T.SRGBColorSpace;
      apply(texture);
      invalidate();
    };
    const textures = [
      load("/showroom/limestone.webp", (tex) => {
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(62, entrance ? 8 : 62);
        tex.anisotropy = Math.min(
          8,
          this.renderer.capabilities.getMaxAnisotropy(),
        );
        this.stone.map = tex;
        this.stone.bumpMap = tex;
        this.stone.bumpScale = 0.002;
        this.stone.needsUpdate = true;
      }),
    ];
    if (entrance)
      textures.push(
        load("/showroom/villa-hd.webp", (tex) => {
          const material = new T.MeshBasicMaterial({ map: tex, toneMapped: false });
          material.onBeforeCompile = (shader) => {
            shader.uniforms.uVillaTime = this.villaTime;
            shader.uniforms.uVillaWind = this.villaWind;
            shader.fragmentShader = `uniform float uVillaTime;\nuniform float uVillaWind;\n${shader.fragmentShader}`.replace(
              "#include <map_fragment>",
              `#ifdef USE_MAP
                vec2 imageUv = vMapUv;
                float canopy = (1.0 - smoothstep(0.22, 0.49, imageUv.x))
                  * smoothstep(0.47, 0.72, imageUv.y);
                float leftShrubs = (1.0 - smoothstep(0.18, 0.43, imageUv.x))
                  * smoothstep(0.22, 0.35, imageUv.y)
                  * (1.0 - smoothstep(0.48, 0.58, imageUv.y));
                float rightShrubs = smoothstep(0.71, 0.88, imageUv.x)
                  * smoothstep(0.19, 0.32, imageUv.y)
                  * (1.0 - smoothstep(0.48, 0.59, imageUv.y));
                float balconyLeaves = 1.0 - smoothstep(
                  0.035, 0.075, distance(imageUv, vec2(0.40, 0.61))
                );
                float gust = 0.74 + 0.26 * sin(uVillaTime * 0.48);
                imageUv.x += canopy * gust * uVillaWind * (
                  0.008 * sin(uVillaTime * 1.32 + imageUv.y * 5.5)
                  + 0.002 * sin(uVillaTime * 2.67 + imageUv.x * 17.0)
                );
                imageUv.y += canopy * uVillaWind * 0.002 * sin(uVillaTime * 1.58 + imageUv.x * 12.0);
                imageUv.x += (leftShrubs + rightShrubs) * gust * uVillaWind * 0.0038
                  * sin(uVillaTime * 1.72 + imageUv.y * 12.0);
                imageUv.x += balconyLeaves * gust * uVillaWind * 0.0048
                  * sin(uVillaTime * 1.47 + imageUv.y * 13.0);
                float driveway = (1.0 - smoothstep(0.17, 0.43, imageUv.y))
                  * (0.8 + 0.2 * (1.0 - smoothstep(0.20, 0.82, imageUv.x)));
                float shiftingShade = 0.5 + 0.5
                  * sin(imageUv.x * 21.0 + imageUv.y * 17.0 + uVillaTime * 0.88)
                  * sin(imageUv.x * 10.0 - imageUv.y * 15.0 - uVillaTime * 1.04);
                vec4 villaColor = texture2D(map, imageUv);
                villaColor.rgb *= 1.0 - driveway * shiftingShade * 0.15;
                diffuseColor *= villaColor;
              #endif`,
            );
          };
          const image = tex.image as HTMLImageElement;
          const plate = new T.Mesh(
            new T.PlaneGeometry(image.naturalWidth / image.naturalHeight, 1),
            material,
          );
          plate.name = "villa";
          this.architecture.add(plate);
        }),
      );
    this.ready = Promise.allSettled(textures).then(() => {});
  }

  setDesign(design: GateDesign) {
    if (this.design === design) return;
    if (this.gate) {
      this.scene.remove(this.gate.root);
      this.gate.dispose();
    }
    this.gate = buildIron(design);
    this.design = design;
    this.scene.add(this.gate.root);
    const reach = Math.max(3, this.gate.width * 0.68);
    Object.assign(this.sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      far: reach * 5 + 12,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    if (this.entrance && !this.architecture.getObjectByName("prag"))
      this.buildThreshold(this.gate.width);
  }
  private buildThreshold(width: number) {
    const sill = new T.Group();
    sill.name = "prag";
    this.architecture.add(sill);
    const mat = this.stone.clone();
    mat.color.set("#928371");
    void this.ready.then(() => {
      if (this.dead || !this.stone.map) return;
      const map = this.stone.map.clone();
      map.repeat.set(1, 1);
      this.textures.push(map);
      mat.map = map;
      mat.bumpMap = map;
      mat.bumpScale = 0.004;
      mat.needsUpdate = true;
    });
    function block(
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
    ) {
      const o = new T.Mesh(new RoundedBoxGeometry(w, h, d, 1, 0.005), mat);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      sill.add(o);
    }
    for (const sign of [-1, 1]) {
      const x = sign * (width / 2 + 0.24);
      for (let j = 0; j < 7; j++)
        block(0.385, 0.259, 0.46, x, j * 0.264 + 0.13, -0.09);
      block(0.437, 0.082, 0.512, x, 1.885, -0.09);
    }

  }
  private size(w: number, h: number) {
    w = Math.max(1, Math.round(w));
    h = Math.max(1, Math.round(h));
    if (
      this.renderer.domElement.width !== w ||
      this.renderer.domElement.height !== h
    )
      this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = 33;
    this.camera.clearViewOffset();
    this.camera.up.set(0, 1, 0);
  }
  private surface(photo: boolean) {
    this.floor.material = photo || this.entrance ? this.shadow : this.stone;
    this.renderer.setClearColor(
      photo || this.entrance ? 0x000000 : 0xd9d3c5,
      photo || this.entrance ? 0 : 1,
    );
    this.scene.fog =
      photo || this.entrance ? null : new T.Fog(0xd9d3c5, Math.max(12,(this.gate?.width ?? 4)*3), 55);
  }
  drawEntrance(w: number, h: number, progress: number, time = 0) {
    if (!this.gate) return;
    const shadowFrame = `${w}/${h}/${progress}`;
    this.renderer.shadowMap.autoUpdate = false;
    if (shadowFrame !== this.lastEntranceFrame) {
      this.renderer.shadowMap.needsUpdate = true;
      this.lastEntranceFrame = shadowFrame;
    }
    this.size(w, h);
    this.surface(false);
    const t = T.MathUtils.smoothstep(progress, 0, 0.81),
      forward = T.MathUtils.smoothstep(progress, 0.1, 1);
    this.gate.open(t);
    const portrait = this.camera.aspect < 1.1;
    this.camera.fov = 46;
    const startDistance = Math.max(4.65, 5.35 / (2 * Math.tan(rad(23)) * this.camera.aspect));
    this.camera.position.set(
      mix(portrait ? 0.1 : 0.22, 0.15, forward),
      mix(1.48, 1.52, forward),
      mix(startDistance, -1.15, forward),
    );
    this.camera.lookAt(
      mix(0.05, 0, forward),
      mix(1.48 + startDistance * 0.046, 1.32, forward),
      mix(0, -6, forward),
    );
    const villa = this.architecture.getObjectByName("villa");
    if (villa instanceof T.Mesh) {
      const height = 2 * (startDistance + 14) * Math.tan(rad(23));
      const baseScale = height * Math.max(1, this.camera.aspect / villa.geometry.parameters.width) * 1.12;
      villa.scale.setScalar(baseScale * (1 + 0.004 * Math.sin(time * 0.22)));
      villa.position.set(
        -0.45 + 0.035 * Math.sin(time * 0.26),
        1.48 + (startDistance + 14) * 0.046,
        -14,
      );
      this.villaTime.value = time;
      this.villaWind.value = portrait ? 1.7 : 1;
    }
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }
  private compose(
    w: number,
    h: number,
    view: CameraView,
    photo: boolean,
    placement?: Placement,
  ) {
    const gate = this.gate!;
    this.size(w, h);
    this.surface(photo);
    gate.open(view.open ?? 0);
    const aspect = w / h,
      fov = rad(33),
      openSlide =
        this.design?.mechanism === "slide" && this.design.product !== "fence"
          ? (view.open ?? 0)
          : 0;
    const span = gate.width * (1 + 0.96 * openSlide);
    let distance =
      Math.max(
        span / (2 * Math.tan(fov / 2) * aspect),
        gate.height / (2 * Math.tan(fov / 2)),
      ) * 1.24;
    let target = new T.Vector3((span - gate.width) / 2, gate.height * 0.5, 0);
    let yaw = rad(view.yaw),
      pitch = rad(view.pitch);
    if (photo && placement) {
      distance =
        gate.width / ((2 * Math.tan(fov / 2) * aspect * placement.size) / 100);
      target = new T.Vector3(0, gate.height * 0.46, 0);
    } else if (view.detail) {
      const isGate =
        this.design?.product !== "fence" && this.design?.mechanism !== "slide";
      target = new T.Vector3(
        isGate ? 0.105 : -gate.width / 2,
        isGate ? gate.height * 0.51 : gate.height,
        0.035,
      );
      distance = 0.69 / Math.min(1, aspect);
      yaw += 0.23;
      pitch += 0.045;
      if (isGate && openSlide === 0 && (view.open ?? 0) > 0) {
        const pivot = gate.width / 2 - 0.065;
        target
          .sub(new T.Vector3(pivot, 0, 0))
          .applyAxisAngle(
            new T.Vector3(0, 1, 0),
            -(view.open ?? 0) * Math.PI * 0.49,
          )
          .add(new T.Vector3(pivot, 0, 0));
      }
    }
    if (!photo) distance /= view.zoom ?? 1;
    this.camera.position
      .set(
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      )
      .multiplyScalar(distance)
      .add(target);
    this.camera.lookAt(target);
    this.camera.updateProjectionMatrix();
    if (photo && placement) {
      this.camera.rotateZ(-rad(placement.tilt));
      this.camera.updateMatrixWorld();
      const ground = new T.Vector3().project(this.camera);
      this.camera.projectionMatrix.elements[8] +=
        ground.x - (placement.x / 50 - 1);
      this.camera.projectionMatrix.elements[9] +=
        ground.y - (1 - placement.y / 50);
      this.camera.projectionMatrixInverse
        .copy(this.camera.projectionMatrix)
        .invert();
    }
  }
  drawStudio(
    target: HTMLCanvasElement,
    view: CameraView,
    photo: PropertyPhoto | null,
    placement: Placement,
  ) {
    const ctx = target.getContext("2d");
    if (!ctx || !this.gate) return;
    const fit = photo
      ? Math.min(target.width / photo.width, target.height / photo.height)
      : 1;
    const w = photo ? Math.round(photo.width * fit) : target.width,
      h = photo ? Math.round(photo.height * fit) : target.height;
    const x = (target.width - w) / 2,
      y = (target.height - h) / 2;
    this.compose(w, h, view, !!photo, placement);
    this.renderer.render(this.scene, this.camera);
    ctx.resetTransform();
    ctx.clearRect(0, 0, target.width, target.height);
    if (photo) ctx.drawImage(photo.source, x, y, w, h);
    ctx.drawImage(this.renderer.domElement, x, y, w, h);
  }
  pick(u: number, v: number) {
    if (!this.gate || this.design?.product !== "fence") return null;
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), this.camera);
    const hit = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 0, 1), 0),
      new T.Vector3(),
    );
    if (!hit || hit.y < 0 || hit.y > this.gate.height) return null;
    const i = Math.floor(
      (hit.x / this.gate.width + 0.5) * this.gate.sections.length,
    );
    return i >= 0 && i < this.gate.sections.length ? i : null;
  }
  renderPart(kind: Part) {
    if (this.gate) this.gate.root.visible = false;
    if (this.study) {
      this.scene.remove(this.study.root);
      this.study.dispose();
    }
    this.study = studyPart(kind);
    this.scene.add(this.study.root);
    const box = new T.Box3().setFromObject(this.study.root);
    const center = box.getCenter(new T.Vector3()),
      size = box.getSize(new T.Vector3());
    this.size(224, 176);
    this.surface(true);
    this.floor.visible = false;
    this.camera.position
      .copy(center)
      .add(
        new T.Vector3(0.36, 0.2, 1)
          .normalize()
          .multiplyScalar(Math.max(size.y, size.x / 1.27) * 2.22),
      );
    this.camera.lookAt(center);
    this.camera.updateProjectionMatrix();
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    this.dead = true;
    this.gate?.dispose();
    this.study?.dispose();
    this.environment.dispose();
    this.textures.forEach((t) => t.dispose());
    this.architecture.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    this.floor.geometry.dispose();
    this.stone.dispose();
    this.shadow.dispose();
    this.sun.shadow.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
