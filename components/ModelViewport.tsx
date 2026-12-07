"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent,
  type RefObject,
} from "react";
import type { GateDesign } from "../lib/catalog";
import { paintModel, pickPanel, type IronModel } from "../lib/iron-model";
import { reducedQuery } from "../lib/motion";
import { paintProperty, previewPng, type Placement, type PropertyPhoto } from "../lib/property-photo";
import type { CameraView, Showroom, StageOptions } from "../lib/showroom/scene";

export const defaultView: CameraView = { yaw: -19, pitch: 10, open: 0 };
export const defaultPlacement: Placement = { x: 56, y: 82, size: 63, tilt: 0 };

export type StageCapture = {
  /** The model composed onto the property photograph, at photo resolution. */
  photo: (image: PropertyPhoto) => string;
  /** A small still of whatever the stage currently shows. */
  thumbnail: () => string | null;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const fitPhoto = (photo: PropertyPhoto, width: number, height: number) =>
  Math.min(width / photo.width, height / photo.height);

export function ModelViewport({
  design,
  capture,
  model,
  view,
  changeView,
  photo,
  placement,
  changePlacement,
  description,
  panelCount,
  onSelect,
  options,
}: {
  panelCount: number;
  onSelect: (index: number) => void;
  design: GateDesign;
  capture: RefObject<StageCapture | null>;
  model: IronModel;
  view: CameraView;
  changeView: (view: CameraView) => void;
  photo: PropertyPhoto | null;
  placement: Placement;
  changePlacement: (value: Placement) => void;
  description: string;
  options: StageOptions;
}) {
  const [photoTool, setPhotoTool] = useState<"move" | "scale" | "rotate">("move");
  const canvas = useRef<HTMLCanvasElement>(null);
  const wipe = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; view: CameraView; placement: Placement } | null>(null);
  const renderer = useRef<Showroom | null>(null);
  const shown = useRef<CameraView>(view);
  const lastLook = useRef("");
  const [ready, setReady] = useState(false);

  const draw = useCallback(
    (camera: CameraView) => {
      const node = canvas.current;
      const context = node?.getContext("2d");
      if (!node || !context) return;
      const { width, height } = node.getBoundingClientRect();
      if (!width || !height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round(width * dpr),
        h = Math.round(height * dpr);
      if (node.width !== w || node.height !== h) {
        node.width = w;
        node.height = h;
      }
      if (ready && renderer.current) {
        renderer.current.setDesign(design);
        renderer.current.drawStudio(node, camera, photo, placement, options);
        return;
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);
      if (photo) {
        const scale = fitPhoto(photo, width, height);
        context.translate((width - photo.width * scale) / 2, (height - photo.height * scale) / 2);
        context.scale(scale, scale);
        paintProperty(context, photo, placement, model, camera);
      } else paintModel(context, model, camera, width, height);
    },
    [ready, design, photo, placement, model, options],
  );

  useImperativeHandle(
    capture,
    () => ({
      photo(image) {
        const room = renderer.current;
        if (!ready || !room) return previewPng(image, placement, model, view);
        const result = document.createElement("canvas");
        result.width = image.width;
        result.height = image.height;
        room.setDesign(design);
        room.drawStudio(result, view, image, placement);
        const data = result.toDataURL("image/png");
        draw(shown.current);
        return data;
      },
      thumbnail() {
        const node = canvas.current;
        if (!node?.width) return null;
        const still = document.createElement("canvas");
        still.width = 720;
        still.height = Math.round((720 * node.height) / node.width);
        const context = still.getContext("2d");
        if (!context) return null;
        context.fillStyle = options.ambience === "dusk" ? "#171914" : "#e4ded0";
        context.fillRect(0, 0, still.width, still.height);
        context.drawImage(node, 0, 0, still.width, still.height);
        return still.toDataURL("image/jpeg", 0.86);
      },
    }),
    [ready, design, view, placement, model, options, draw],
  );

  useEffect(() => {
    let dead = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void import("../lib/showroom/scene")
          .then(async ({ Showroom }) => {
            if (dead) return;
            const room = new Showroom();
            renderer.current = room;
            await room.ready;
            if (!dead) setReady(true);
          })
          .catch(() => {});
      },
      { rootMargin: "320px" },
    );
    if (canvas.current) observer.observe(canvas.current);
    return () => {
      dead = true;
      observer.disconnect();
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, []);

  // A bronze edge sweeps the old design away when its look changes.
  const look = [design.product, design.style, design.finish, design.mechanism, options.ambience].join();
  useEffect(() => {
    const node = canvas.current,
      overlay = wipe.current;
    const changed = lastLook.current && lastLook.current !== look;
    lastLook.current = look;
    if (!changed || !node?.width || !overlay || matchMedia(reducedQuery).matches) return;
    overlay.width = node.width;
    overlay.height = node.height;
    overlay.getContext("2d")?.drawImage(node, 0, 0);
    const parent = overlay.parentElement!;
    parent.classList.remove("is-wiping");
    void parent.offsetWidth;
    parent.classList.add("is-wiping");
  }, [look]);

  // Ease the camera and gate leaves towards the requested view.
  useEffect(() => {
    let frame = 0;
    const instant = matchMedia(reducedQuery).matches;
    function step() {
      const from = shown.current;
      const next: CameraView = { ...view };
      let moving = false;
      const ease = (key: "yaw" | "pitch" | "open" | "zoom", fallback: number, rate: number) => {
        const target = view[key] ?? fallback,
          current = from[key] ?? fallback;
        const done = instant || Math.abs(target - current) < 0.004;
        next[key] = done ? target : current + (target - current) * rate;
        if (!done) moving = true;
      };
      ease("yaw", 0, drag.current ? 0.55 : 0.14);
      ease("pitch", 0, drag.current ? 0.55 : 0.14);
      ease("open", 0, 0.065);
      ease("zoom", 1, 0.18);
      shown.current = next;
      draw(next);
      if (moving) frame = requestAnimationFrame(step);
    }
    step();
    const node = canvas.current;
    const observer = new ResizeObserver(() => draw(shown.current));
    if (node) observer.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [view, draw]);

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    const { width, height } = event.currentTarget.getBoundingClientRect();
    if (!photo) {
      changeView({
        ...start.view,
        yaw: Math.round(clamp(start.view.yaw - (dx * 180) / width, -180, 180)),
        pitch: Math.round(clamp(start.view.pitch + (dy * 70) / height, -10, 55)),
      });
      return;
    }
    const scale = fitPhoto(photo, width, height);
    if (photoTool === "scale") {
      const size = Math.round(clamp(start.placement.size * Math.exp(((dx - dy) * 2) / width), 10, 150));
      changePlacement({ ...start.placement, size });
    } else if (photoTool === "rotate") {
      const tilt = Math.round(clamp(start.placement.tilt + (dx * 70) / width, -25, 25));
      changePlacement({ ...start.placement, tilt });
    } else {
      changePlacement({
        ...start.placement,
        x: clamp(start.placement.x + (100 * dx) / (photo.width * scale), 0, 100),
        y: clamp(start.placement.y + (100 * dy) / (photo.height * scale), 0, 100),
      });
    }
  }

  return (
    <div className="viewer">
      <div className="viewer-surface">
        <canvas
          className={`model-canvas${photo ? " with-photo" : ""}`}
          ref={canvas}
          data-renderer={ready ? "three" : "canvas"}
          data-cursor="Povucite"
          role="img"
          aria-label={`${photo ? "Na fotografiji" : "3D model"} · ${description}`}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, view, placement };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={move}
          onPointerUp={(event) => {
            const start = drag.current;
            if (!start || photo || !panelCount || Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5)
              return;
            const rect = event.currentTarget.getBoundingClientRect();
            const x = event.clientX - rect.x,
              y = event.clientY - rect.y;
            const hit =
              ready && renderer.current
                ? renderer.current.pick(x / rect.width, y / rect.height)
                : pickPanel(model, panelCount, view, rect.width, rect.height, x, y);
            if (hit !== null) onSelect(hit);
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        />
        <canvas className="viewer-wipe" ref={wipe} aria-hidden="true" />
        <i className="viewer-blade" aria-hidden="true" />
      </div>
      {photo && (
        <div className="placement-toolbar" role="group" aria-label="Alati za fotografiju">
          {(["move", "scale", "rotate"] as const).map((tool) => (
            <button type="button" key={tool} aria-pressed={tool === photoTool} onClick={() => setPhotoTool(tool)}>
              {{ move: "Pomjeri", scale: "Promijeni veličinu", rotate: "Nagni" }[tool]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
