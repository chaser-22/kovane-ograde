"use client";

import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";
import { barWidths, profiles, sectionName, type GateBuild, type Member } from "../../lib/catalog";
import { company } from "../../lib/company";
import { reducedQuery } from "../../lib/motion";
import { defaultPlacement, type Placement, type PropertyPhoto } from "../../lib/property-photo";
import type { Ambience, CameraView, Showroom } from "../../lib/showroom/scene";
import { Toggle } from "./controls";
import { Tool } from "./icons";

export const views = {
  front: { yaw: 0, pitch: 4, zoom: 1, detail: false },
  angle: { yaw: -22, pitch: 10, zoom: 1, detail: false },
  close: { yaw: -19, pitch: 8, zoom: 1, detail: true },
};
export const defaultView: CameraView = { ...views.angle, open: 0 };

export type Capture = {
  /** A labelled PNG of the design, on the photograph when one is given. */
  picture: (photo: PropertyPhoto | null) => string | null;
  /** A small still of whatever the stage currently shows. */
  thumbnail: () => string | null;
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const zoomBy = (view: CameraView, factor: number): CameraView => ({
  ...view,
  zoom: clamp(view.zoom * factor, 0.65, 2.8),
});
export const resizeBy = (placement: Placement, factor: number): Placement => ({
  ...placement,
  size: Math.round(clamp(placement.size * factor, 10, 150)),
});

type Props = {
  build: GateBuild;
  selected: string | null;
  view: CameraView;
  changeView: (view: CameraView) => void;
  photo: PropertyPhoto | null;
  placement: Placement;
  changePlacement: (value: Placement) => void;
  ambience: Ambience;
  measures: boolean;
  onPick: (id: string | null) => void;
};

/** Draws without WebGL: the elevation alone, or over the photograph. */
type FlatPainter = (context: CanvasRenderingContext2D, now: Props, width: number, height: number) => void;

export function Stage({
  capture,
  description,
  title,
  corner,
  card,
  tools,
  ...props
}: Props & {
  capture: RefObject<Capture | null>;
  description: string;
  title: string;
  corner: ReactNode;
  card: ReactNode;
  tools: ReactNode;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wipe = useRef<HTMLCanvasElement>(null);
  const room = useRef<Showroom | null>(null);
  const flat = useRef<FlatPainter | null>(null);
  const latest = useRef(props);
  const shown = useRef({ ...props.view, padding: 1.2 });
  const redraw = useRef(() => {});
  const lastLook = useRef("");
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ view: props.view, placement: props.placement, x: 0, y: 0, spread: 0, moved: false });
  const [engine, setEngine] = useState<"loading" | "three" | "flat" | "failed">("loading");
  const [touched, setTouched] = useState(false);
  const { build, photo, ambience } = props;

  // One frame at most per change, easing the camera towards where it should be.
  useEffect(() => {
    let frame = 0;
    function paint() {
      const node = canvas.current,
        context = node?.getContext("2d"),
        now = latest.current;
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
      if (room.current) {
        room.current.setDesign(now.build, now.selected ?? undefined);
        room.current.drawStudio(node, shown.current, now.photo, now.placement, {
          ambience: now.ambience,
          measures: now.measures,
          padding: shown.current.padding,
        });
      } else if (flat.current) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, w, h);
        flat.current(context, now, w, h);
      }
    }
    function step() {
      frame = 0;
      const now = latest.current,
        from = shown.current;
      const instant = matchMedia(reducedQuery).matches;
      const target = { ...now.view, padding: now.measures ? 1.36 : 1.2 };
      const next = { ...target };
      let moving = false;
      const dragging = pointers.current.size > 0;
      const rates = { yaw: dragging ? 0.55 : 0.16, pitch: dragging ? 0.55 : 0.16, zoom: 0.22, open: 0.07, padding: 0.2 };
      for (const key of ["yaw", "pitch", "zoom", "open", "padding"] as const) {
        if (instant || Math.abs(target[key] - from[key]) < 0.004) continue;
        next[key] = from[key] + (target[key] - from[key]) * rates[key];
        moving = true;
      }
      shown.current = next;
      paint();
      if (moving) redraw.current();
    }
    redraw.current = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };
    const observer = new ResizeObserver(() => redraw.current());
    if (canvas.current) observer.observe(canvas.current);
    redraw.current();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      redraw.current = () => {};
    };
  }, []);

  useEffect(() => {
    latest.current = props;
    redraw.current();
  });

  // The 3D engine is fetched only when the Studio comes near.
  useEffect(() => {
    let dead = false;
    async function start() {
      const { Showroom } = await import("../../lib/showroom/scene");
      if (dead) return;
      try {
        const next = new Showroom();
        await next.ready;
        if (dead) return next.dispose();
        room.current = next;
        setEngine("three");
      } catch {
        // No WebGL: a flat elevation of the same model.
        const [{ buildIron }, { paintElevation }] = await Promise.all([
          import("../../lib/showroom/forge"),
          import("../../lib/showroom/flat"),
        ]);
        flat.current = (context, { build, selected, photo, placement }, width, height) => {
          const gate = buildIron(build, { selected: selected ?? undefined });
          if (!photo) paintElevation(context, gate, { x: 0, y: 0, width, height });
          else {
            const fit = Math.min(width / photo.width, height / photo.height),
              w = photo.width * fit,
              h = photo.height * fit,
              left = (width - w) / 2,
              top = (height - h) / 2,
              span = (w * placement.size) / 100;
            context.drawImage(photo.source, left, top, w, h);
            paintElevation(context, gate, {
              x: left + (w * placement.x) / 100 - span / 2,
              y: top,
              width: span,
              height: h,
              ground: top + (h * placement.y) / 100,
            });
          }
          gate.dispose();
        };
        setEngine("flat");
      }
      redraw.current();
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        start().catch(() => setEngine("failed"));
      },
      { rootMargin: "600px" },
    );
    if (canvas.current) observer.observe(canvas.current);
    return () => {
      dead = true;
      observer.disconnect();
      room.current?.dispose();
      room.current = null;
    };
  }, []);

  // A bronze edge sweeps the old design away when its look changes.
  const look = [build.style, build.finish, build.sections.map((section) => section.kind).join(), ambience, !!photo].join();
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

  useImperativeHandle(capture, () => ({
    picture(image) {
      const result = document.createElement("canvas");
      result.width = image?.width ?? 1600;
      result.height = image?.height ?? 1000;
      const context = result.getContext("2d");
      if (!context) return null;
      const now = latest.current;
      if (room.current) {
        room.current.setDesign(now.build);
        room.current.drawStudio(result, now.view, image, now.placement, {
          ambience: now.ambience,
          measures: !image && now.measures,
        });
        redraw.current();
      } else if (flat.current) {
        context.fillStyle = "#e4ded0";
        context.fillRect(0, 0, result.width, result.height);
        flat.current(context, { ...now, selected: null, photo: image }, result.width, result.height);
      } else return null;
      // Every saved picture says that it is a concept, not an installation.
      const size = Math.max(14, Math.round(result.width / 75));
      const label = `${company.name} · konceptualni prikaz`;
      context.font = `700 ${size}px "Manrope Variable", sans-serif`;
      context.textBaseline = "middle";
      context.fillStyle = "rgb(23 25 22 / 0.72)";
      context.fillRect(0, result.height - size * 2.4, context.measureText(label).width + size * 2, size * 2.4);
      context.fillStyle = "#f5f2eb";
      context.fillText(label, size, result.height - size * 1.2);
      return result.toDataURL("image/png");
    },
    thumbnail() {
      const node = canvas.current;
      if (!node?.width || engine === "loading") return null;
      const still = document.createElement("canvas");
      still.width = 720;
      still.height = Math.round((720 * node.height) / node.width);
      const context = still.getContext("2d");
      if (!context) return null;
      context.fillStyle = latest.current.ambience === "dusk" ? "#171914" : "#e4ded0";
      context.fillRect(0, 0, still.width, still.height);
      context.drawImage(node, 0, 0, still.width, still.height);
      return still.toDataURL("image/jpeg", 0.86);
    },
  }));

  // A trackpad pinch (or Ctrl + wheel) zooms; a plain wheel still scrolls the page.
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      const now = latest.current,
        factor = Math.exp(-event.deltaY / 220);
      if (now.photo) now.changePlacement(resizeBy(now.placement, factor));
      else now.changeView(zoomBy(now.view, factor));
    }
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, []);

  /** Restart the gesture from where the fingers are now. */
  function anchor(moved: boolean) {
    const points = [...pointers.current.values()];
    const x = points.reduce((sum, point) => sum + point.x, 0) / points.length,
      y = points.reduce((sum, point) => sum + point.y, 0) / points.length;
    const spread = points.length > 1 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0;
    gesture.current = { view: latest.current.view, placement: latest.current.placement, x, y, spread, moved };
  }

  function down(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    anchor(pointers.current.size > 1);
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const start = gesture.current,
      now = latest.current;
    const points = [...pointers.current.values()];
    if (points.length > 1) {
      if (!start.spread) return;
      const factor = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) / start.spread;
      if (now.photo) now.changePlacement(resizeBy(start.placement, factor));
      else now.changeView(zoomBy(start.view, factor));
      return;
    }
    const dx = event.clientX - start.x,
      dy = event.clientY - start.y;
    if (!start.moved && Math.hypot(dx, dy) < 6) return;
    start.moved = true;
    setTouched(true);
    const { width, height } = event.currentTarget.getBoundingClientRect();
    if (now.photo) {
      const fit = Math.min(width / now.photo.width, height / now.photo.height);
      now.changePlacement({
        ...start.placement,
        x: clamp(start.placement.x + (100 * dx) / (now.photo.width * fit), 0, 100),
        y: clamp(start.placement.y + (100 * dy) / (now.photo.height * fit), 0, 100),
      });
    } else
      now.changeView({
        ...start.view,
        yaw: Math.round(clamp(start.view.yaw - (dx * 180) / width, -180, 180)),
        pitch: Math.round(clamp(start.view.pitch + (dy * 70) / height, -10, 55)),
      });
  }

  function up(event: PointerEvent<HTMLCanvasElement>) {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size) return anchor(true);
    const now = latest.current;
    if (event.type !== "pointerup" || gesture.current.moved || now.photo) return;
    setTouched(true);
    const box = event.currentTarget.getBoundingClientRect();
    now.onPick(
      room.current?.pick((event.clientX - box.x) / box.width, (event.clientY - box.y) / box.height) ?? null,
    );
  }

  function keys(event: React.KeyboardEvent) {
    const now = latest.current;
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const step = arrows[event.key];
    const factor = event.key === "+" || event.key === "=" ? 1.15 : event.key === "-" ? 1 / 1.15 : 0;
    if (step) {
      if (now.photo)
        now.changePlacement({
          ...now.placement,
          x: clamp(now.placement.x + step[0] * 2, 0, 100),
          y: clamp(now.placement.y + step[1] * 2, 0, 100),
        });
      else
        now.changeView({
          ...now.view,
          yaw: clamp(now.view.yaw + step[0] * 12, -180, 180),
          pitch: clamp(now.view.pitch - step[1] * 6, -10, 55),
        });
    } else if (factor) {
      if (now.photo) now.changePlacement(resizeBy(now.placement, factor));
      else now.changeView(zoomBy(now.view, factor));
    } else if (event.key === "0") {
      if (now.photo) now.changePlacement(defaultPlacement);
      else now.changeView({ ...defaultView, open: now.view.open });
    } else return;
    event.preventDefault();
    setTouched(true);
  }

  return (
    <div className="stage-frame" data-ambience={photo ? "day" : ambience} data-photo={photo ? "" : undefined}>
      <div className="viewer">
        <canvas
          className="model-canvas"
          ref={canvas}
          data-renderer={engine}
          data-cursor="Povucite"
          tabIndex={0}
          role="application"
          aria-label={`${photo ? "Na fotografiji" : "3D prikaz"}: ${description}. Strelice ${photo ? "pomjeraju" : "okreću"} model, plus i minus mijenjaju veličinu.`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={up}
          onKeyDown={keys}
        />
        <canvas className="viewer-wipe" ref={wipe} aria-hidden="true" />
        <i className="viewer-blade" aria-hidden="true" />
        <div className="stage-info">
          <b>{title}</b>
          <span>Konceptualni prikaz. Tehnički nacrt i cijena izrađuju se posebno.</span>
        </div>
        <div className="stage-corner">{corner}</div>
        {engine === "loading" && (
          <p className="stage-loading" role="status">
            Pripremamo 3D prikaz…
          </p>
        )}
        {engine === "failed" && (
          <p className="stage-loading" role="status">
            Prikaz se nije učitao. Osvježite stranicu.
          </p>
        )}
        {engine === "three" && !touched && !card && (
          <p className="stage-hint" aria-hidden="true">
            {photo ? "Povucite model na svoj prilaz" : "Povucite da okrenete"}
          </p>
        )}
        {card}
      </div>
      <div className="stage-tools">{tools}</div>
    </div>
  );
}

/** Edits one upright bar, chosen on the model. */
export function BarCard({
  build,
  ids,
  id,
  onSelect,
  onChange,
  onReset,
}: {
  build: GateBuild;
  ids: string[];
  id: string;
  onSelect: (id: string | null) => void;
  onChange: (change: Member) => void;
  onReset: () => void;
}) {
  const [section, bar] = id.split(":").map(Number);
  const member = build.members[id] ?? {};
  const index = ids.indexOf(id);
  const step = (by: number) => onSelect(ids[(index + by + ids.length) % ids.length]);
  const classic = build.style === "classic";
  return (
    <div
      className="bar-card"
      role="group"
      aria-label="Pojedinačna šipka"
      onKeyDown={(event) => event.key === "Escape" && onSelect(null)}
    >
      <div className="bar-card-head">
        <button type="button" aria-label="Prethodna šipka" onClick={() => step(-1)}>
          <Tool name="previous" />
        </button>
        <p aria-live="polite">
          <b>Šipka {bar}</b>
          <small>{sectionName(build.sections, section)}</small>
        </p>
        <button type="button" aria-label="Sljedeća šipka" onClick={() => step(1)}>
          <Tool name="next" />
        </button>
        <button type="button" className="bar-card-close" aria-label="Zatvorite uređivanje šipke" onClick={() => onSelect(null)}>
          <Tool name="close" />
        </button>
      </div>
      <div className="bar-card-body">
        <label>
          <span>Profil</span>
          <select
            value={member.profile ?? ""}
            onChange={(event) => onChange({ profile: (event.target.value || undefined) as Member["profile"] })}
          >
            <option value="">Profil kao ostale</option>
            {Object.entries(profiles).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Debljina</span>
          <select
            value={member.thickness ?? ""}
            onChange={(event) => onChange({ thickness: Number(event.target.value) || undefined })}
          >
            <option value="">Debljina kao ostale</option>
            {barWidths.map((width) => (
              <option key={width} value={width}>
                {width} mm
              </option>
            ))}
          </select>
        </label>
        {classic && (
          <>
            <Toggle label="Vrh" checked={member.tip ?? build.tip !== "none"} onChange={(tip) => onChange({ tip })} />
            <Toggle label="Prstenovi" checked={member.collar ?? build.rings} onChange={(collar) => onChange({ collar })} />
          </>
        )}
      </div>
      <button type="button" className="plain-button" disabled={!build.members[id]} onClick={onReset}>
        Vratite kao ostale
      </button>
    </div>
  );
}
