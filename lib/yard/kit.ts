import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/** A transparent canvas, so the scenes sit directly on the page's paper. */
export function createRenderer() {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.NeutralToneMapping;
  return renderer;
}

/** A neutral photo studio for the metal to reflect. */
export function studioEnvironment(renderer: T.WebGLRenderer) {
  const room = new RoomEnvironment();
  const pmrem = new T.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.04);
  pmrem.dispose();
  room.dispose();
  return target;
}

/** Soft daylight from the upper left, with one shadow over `span` metres each way. */
export function daylight(scene: T.Scene, span: number) {
  const key = new T.DirectionalLight("#fff4e6", 2.1);
  key.position.set(-6, 10, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 36 });
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 4;
  const fill = new T.DirectionalLight("#dfe7f5", 0.55);
  fill.position.set(7, 4, 3);
  scene.add(key, fill, new T.HemisphereLight("#ffffff", "#b9b1a0", 1.35));
}

export function releaseRenderer(renderer: T.WebGLRenderer) {
  renderer.dispose();
  renderer.forceContextLoss();
}

export function disposeMeshes(root: T.Object3D) {
  root.traverse((item) => {
    if (item instanceof T.Mesh) {
      item.geometry.dispose();
      for (const material of [item.material].flat()) material.dispose();
    }
  });
}
