"use client";

import {
  useImperativeHandle,
  useEffect,
  useRef,
  useState,
  type RefObject,
  type PointerEvent,
} from "react";
import { paintModel, pickPanel, type IronModel } from "../lib/iron-model";
import {
  previewPng,
  paintProperty,
  type Placement,
  type PropertyPhoto,
} from "../lib/property-photo";

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));
import type { GateDesign } from "../lib/catalog";
import type { Showroom, CameraView } from "../lib/showroom/scene";
export const defaultView: CameraView = { yaw: -19, pitch: 10, open: 0 };
export const defaultPlacement: Placement = { x: 56, y: 82, size: 63, tilt: 0 };

function fitPhoto(photo: PropertyPhoto, width: number, height: number) {
  return Math.min(width / photo.width, height / photo.height);
}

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
}: {
  panelCount: number;
  onSelect: (index: number) => void;
  design: GateDesign;
  capture: RefObject<((photo: PropertyPhoto) => string) | null>;
  model: IronModel;
  view: CameraView;
  changeView: (view: CameraView) => void;
  photo: PropertyPhoto | null;
  placement: Placement;
  changePlacement: (value: Placement) => void;
  description: string;
}) {
  const [photoTool,setPhotoTool] = useState<"move" | "scale" | "rotate">("move");
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    view: CameraView;
    placement: Placement;
  } | null>(null);

  const renderer = useRef<Showroom | null>(null);
  const [ready, setReady] = useState(false);
  useImperativeHandle(
    capture,
    () => (image: PropertyPhoto) => {
      const room = renderer.current;
      if (!ready || !room) return previewPng(image, placement, model, view);
      const result = document.createElement("canvas");
      result.width = image.width;
      result.height = image.height;
      room.setDesign(design);
      room.drawStudio(result, view, image, placement);
      const data = result.toDataURL("image/png");
      if (canvas.current)
        room.drawStudio(canvas.current, view, photo, placement);
      return data;
    },
    [ready, design, view, photo, placement, model],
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
            const room = new Showroom(false);
            renderer.current = room;
            await room.ready;
            if (!dead) setReady(true);
          })
          .catch(() => {});
      },
      { rootMargin: "240px" },
    );
    if (canvas.current) observer.observe(canvas.current);
    return () => {
      dead = true;
      observer.disconnect();
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, []);
  useEffect(() => {
    const node = canvas.current;
    const context = node?.getContext("2d");
    if (!node || !context) return;
    function draw() {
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
        renderer.current.drawStudio(node, view, photo, placement);
        return;
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);
      if (photo) {
        const scale = fitPhoto(photo, width, height);
        context.translate(
          (width - photo.width * scale) / 2,
          (height - photo.height * scale) / 2,
        );
        context.scale(scale, scale);
        paintProperty(context, photo, placement, model, view);
      } else {
        const shadow = context.createRadialGradient(0, 0, 0, 0, 0, 1);
        shadow.addColorStop(0, "rgba(62,49,26,.29)");
        shadow.addColorStop(1, "rgba(62,49,26,0)");
        const modelScale =
          0.88 * Math.min(width / model.width, height / model.height);
        context.save();
        context.translate(
          width / 2,
          height / 2 + model.height * modelScale * 0.49,
        );
        context.scale(model.width * modelScale * 0.62, height * 0.055);
        context.fillStyle = shadow;
        context.fillRect(-1, -1, 2, 2);
        context.restore();
        paintModel(context, model, view, width, height);
      }
    }
    draw();
    const observer = new ResizeObserver(() => {
      const rect = node.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (
        node.width !== Math.round(rect.width * dpr) ||
        node.height !== Math.round(rect.height * dpr)
      )
        draw();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [model, view, photo, placement, ready, design, capture]);

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    const { width, height } = event.currentTarget.getBoundingClientRect();
    if (photo) {
      const scale = fitPhoto(photo, width, height);
      if (photoTool === "scale") {
        changePlacement({...start.placement,size:Math.round(clamp(start.placement.size * Math.exp((dx-dy)*2/width),10,150))});
        return;
      }
      if (photoTool === "rotate") {
        changePlacement({...start.placement,tilt:Math.round(clamp(start.placement.tilt + dx*70/width,-25,25))});
        return;
      }
      changePlacement({
        ...start.placement,
        x: clamp(
          start.placement.x + (100 * dx) / (photo.width * scale),
          0,
          100,
        ),
        y: clamp(
          start.placement.y + (100 * dy) / (photo.height * scale),
          0,
          100,
        ),
      });
    } else {
      changeView({
        ...start.view,
        yaw: Math.round(clamp(start.view.yaw - (dx * 180) / width, -180, 180)),
        pitch: Math.round(
          clamp(start.view.pitch + (dy * 70) / height, -10, 55),
        ),
      });
    }
  }

  return (
    <div className="viewer-surface">
    <canvas
      className={`model-canvas${photo ? " with-photo" : ""}`}
      ref={canvas}
      data-renderer={ready ? "three" : "canvas"}
      role="img"
      aria-label={`${photo ? "Na fotografiji" : "3D model"} · ${description}`}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        drag.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          view,
          placement,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={move}
      onPointerUp={(event) => {
        const start = drag.current;
        if (
          !start ||
          photo ||
          !panelCount ||
          Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5
        )
          return;
        const rect = event.currentTarget.getBoundingClientRect();
        const hit =
          ready && renderer.current
            ? renderer.current.pick(
                (event.clientX - rect.x) / rect.width,
                (event.clientY - rect.y) / rect.height,
              )
            : pickPanel(
                model,
                panelCount,
                view,
                rect.width,
                rect.height,
                event.clientX - rect.x,
                event.clientY - rect.y,
              );
        if (hit !== null) onSelect(hit);
      }}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
    />
    {photo && <div className="placement-toolbar" role="group" aria-label="Alati za fotografiju">{(["move","scale","rotate"] as const).map(tool=><button type="button" key={tool} aria-pressed={tool===photoTool} onClick={()=>setPhotoTool(tool)}>{{move:"Pomjeri",scale:"Promijeni veličinu",rotate:"Nagni"}[tool]}</button>)}</div>}
    </div>
  );
}
