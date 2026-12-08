"use client";

import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type ReactNode, type RefObject } from "react";
import { barWidths, profiles, sectionName, underCrest, type GateBuild, type Member } from "../../lib/catalog";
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
  size: clamp(placement.size * factor, 10, 150),
});

type Spring = { at: number; speed: number };
const still = (at: number): Spring => ({ at, speed: 0 });

/**
 * A critically damped spring: it gathers speed, settles without bouncing and
 * behaves the same on a 60 Hz phone and a 144 Hz screen. `time` is roughly how
 * many seconds it lags behind. Returns whether it is still on its way.
 */
function follow(spring: Spring, target: number, time: number, dt: number, fine = 0.0006) {
  const pull = 2 / time,
    step = pull * dt;
  const decay = 1 / (1 + step + 0.48 * step * step + 0.235 * step * step * step);
  const away = spring.at - target,
    drive = (spring.speed + pull * away) * dt;
  spring.speed = (spring.speed - pull * drive) * decay;
  spring.at = target + (away + drive) * decay;
  if (Math.abs(spring.at - target) > fine || Math.abs(spring.speed) > fine * 12) return true;
  spring.at = target;
  spring.speed = 0;
  return false;
}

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

/** Where the fingers or the wheel have got to, before the page has been told. */
type Live = { view?: CameraView; placement?: Placement };
function commit({ view, placement }: Live, to: Props) {
  if (view) to.changeView(view);
  if (placement) to.changePlacement(placement);
}

/** What was last drawn, to tell how the next picture should arrive. */
type Drawn = Pick<Props, "build" | "selected" | "photo"> & { look: string; shape: string };

// A different look is swept in; sizes alone stretch; any other detail dissolves.
const lookOf = ({ build, ambience, photo }: Props) =>
  [build.style, build.finish, build.sections.map((section) => section.kind).join(), ambience, !!photo].join();
const shapeOf = (build: GateBuild) =>
  JSON.stringify({ ...build, sections: build.sections.map((section) => ({ ...section, width: 0, height: 0 })) });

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
  const blade = useRef<HTMLElement>(null);
  const room = useRef<Showroom | null>(null);
  const flat = useRef<FlatPainter | null>(null);
  const latest = useRef(props);
  const redraw = useRef(() => {});
  // While a finger or the wheel is moving, the stage runs ahead of React.
  const live = useRef<Live>({});
  const wheeling = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ view: props.view, placement: props.placement, x: 0, y: 0, spread: 0, moved: false });
  const flick = useRef({ yaw: 0, at: 0, speed: 0 });
  const [engine, setEngine] = useState<"loading" | "three" | "flat" | "failed">("loading");
  const [touched, setTouched] = useState(false);
  const { photo, ambience } = props;

  // Everything that moves is eased here, one frame at a time, until it is at rest.
  useEffect(() => {
    let frame = 0,
      before: Drawn | null = null,
      then = 0;
    const size = { width: 0, height: 0 };
    const { view, placement } = latest.current;
    const springs = {
      yaw: still(view.yaw),
      pitch: still(view.pitch),
      zoom: still(Math.log(view.zoom)),
      close: still(view.detail ? 1 : 0),
      open: still(view.open),
      padding: still(1.2),
      ink: still(0),
      x: still(placement.x),
      y: still(placement.y),
      size: still(Math.log(placement.size)),
      tilt: still(placement.tilt),
      wide: still(1),
      tall: still(1),
    };

    /** Keeps the last picture on top, to be swept or dissolved away. */
    function hold(node: HTMLCanvasElement) {
      const overlay = wipe.current,
        context = overlay?.getContext("2d");
      if (!overlay || !context) return;
      const fading = overlay.getAnimations().length ? Number(getComputedStyle(overlay).opacity) : 0;
      const kept = overlay.width === node.width && overlay.height === node.height;
      if (!kept) {
        overlay.width = node.width;
        overlay.height = node.height;
      }
      if (kept && fading > 0 && fading < 1) {
        // Mid-dissolve, what is on screen is a blend of both pictures.
        context.globalCompositeOperation = "destination-in";
        context.fillStyle = `rgb(0 0 0 / ${fading})`;
        context.fillRect(0, 0, overlay.width, overlay.height);
        context.globalCompositeOperation = "destination-over";
      } else context.clearRect(0, 0, overlay.width, overlay.height);
      context.drawImage(node, 0, 0);
      context.globalCompositeOperation = "source-over";
    }

    function reveal(sweep: boolean) {
      const overlay = wipe.current,
        edge = blade.current;
      if (!overlay || !edge) return;
      for (const node of [overlay, edge]) node.getAnimations().forEach((animation) => animation.cancel());
      if (!sweep) {
        overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: "ease-out" });
        return;
      }
      // A bronze edge sweeps the old design away.
      const timing = { duration: 550, easing: "cubic-bezier(0.7, 0, 0.2, 1)" };
      overlay.animate(
        [
          { opacity: 1, clipPath: "inset(0 0 0 0)" },
          { opacity: 1, clipPath: "inset(0 0 0 100%)" },
        ],
        timing,
      );
      edge.animate([{ left: "0", opacity: 1 }, { opacity: 1, offset: 0.88 }, { left: "100%", opacity: 0 }], timing);
    }

    /** Advances by `dt` seconds and draws. Returns whether another frame is needed. */
    function render(dt: number) {
      const node = canvas.current,
        context = node?.getContext("2d");
      const { width, height } = size;
      if (!node || !context || !width || !height || !(room.current || flat.current)) return false;
      const now = latest.current,
        view = live.current.view ?? now.view,
        placement = live.current.placement ?? now.placement;
      const instant = !room.current || matchMedia(reducedQuery).matches;
      // Very large screens are drawn a little softer rather than slower.
      const dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (width * height)));
      const w = Math.round(width * dpr),
        h = Math.round(height * dpr);
      const resized = node.width !== w || node.height !== h;

      const changed = !before || before.build !== now.build;
      const look = lookOf(now),
        shape = changed ? shapeOf(now.build) : before!.shape;
      const sweep = !!before && before.look !== look;
      const dissolve = !!before && !sweep && (before.shape !== shape || before.selected !== now.selected);
      const arrive = !instant && !resized && (sweep || dissolve);
      if (arrive) hold(node);
      if (resized) {
        node.width = w;
        node.height = h;
      }
      if (before && before.photo !== now.photo) {
        springs.x = still(placement.x);
        springs.y = still(placement.y);
        springs.size = still(Math.log(placement.size));
        springs.tilt = still(placement.tilt);
      }

      if (room.current) {
        const old = room.current.size;
        room.current.setDesign(now.build, now.selected ?? undefined);
        const next = room.current.size;
        if (before && before.build !== now.build) {
          if (!instant && !sweep && !dissolve && old && next) {
            // The new size starts out looking like the old one, then stretches.
            const x = old.width / next.width,
              y = old.height / next.height;
            springs.wide.at *= x;
            springs.wide.speed *= x;
            springs.tall.at *= y;
            springs.tall.speed *= y;
          } else {
            springs.wide = still(1);
            springs.tall = still(1);
          }
        }
      }
      before = { build: now.build, selected: now.selected, photo: now.photo, look, shape };

      const held = pointers.current.size > 0;
      const aims: [keyof typeof springs, number, number, number?][] = [
        ["yaw", view.yaw, held ? 0.035 : 0.2, 0.01],
        ["pitch", view.pitch, held ? 0.035 : 0.2, 0.01],
        ["zoom", Math.log(view.zoom), 0.14],
        ["close", view.detail ? 1 : 0, 0.28],
        ["open", view.open, 0.42],
        ["padding", now.measures ? 1.36 : 1.2, 0.18],
        ["ink", now.measures ? 1 : 0, 0.12],
        ["x", placement.x, held ? 0.035 : 0.1, 0.01],
        ["y", placement.y, held ? 0.035 : 0.1, 0.01],
        ["size", Math.log(placement.size), 0.1],
        ["tilt", placement.tilt, 0.1, 0.01],
        ["wide", 1, 0.13],
        ["tall", 1, 0.13],
      ];
      let moving = false;
      for (const [key, target, time, fine] of aims) {
        if (instant) springs[key] = still(target);
        else if (follow(springs[key], target, time, dt, fine)) moving = true;
      }

      if (room.current) {
        room.current.drawStudio(
          node,
          {
            yaw: springs.yaw.at,
            pitch: springs.pitch.at,
            zoom: Math.exp(springs.zoom.at),
            open: clamp(springs.open.at, 0, 1),
            detail: view.detail,
          },
          now.photo,
          { x: springs.x.at, y: springs.y.at, size: Math.exp(springs.size.at), tilt: springs.tilt.at },
          {
            ambience: now.ambience,
            measures: now.measures,
            padding: springs.padding.at,
            close: clamp(springs.close.at, 0, 1),
            ink: clamp(springs.ink.at, 0, 1),
            stretch: [springs.wide.at, springs.tall.at],
          },
        );
      } else if (flat.current) {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, w, h);
        flat.current(context, { ...now, placement }, w, h);
      }
      if (arrive) reveal(sweep);
      return moving;
    }

    function step(time: number) {
      frame = 0;
      const dt = then ? Math.min(0.05, (time - then) / 1000) : 1 / 60;
      then = time;
      if (render(dt)) redraw.current();
      else then = 0;
    }
    redraw.current = () => {
      if (!frame) frame = requestAnimationFrame(step);
    };
    // Redrawn at once on a new size, so the picture is never shown stretched.
    const observer = new ResizeObserver(([entry]) => {
      size.width = entry.contentRect.width;
      size.height = entry.contentRect.height;
      if (render(0)) redraw.current();
    });
    if (canvas.current) observer.observe(canvas.current);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      redraw.current = () => {};
    };
  }, []);

  useEffect(() => {
    latest.current = props;
    if (!pointers.current.size && !wheeling.current) live.current = {};
    redraw.current();
  });

  // The 3D engine is warmed up while the visitor rests, or when the Studio comes
  // near, so that it is ready on arrival and does not interrupt the scrolling.
  useEffect(() => {
    let dead = false,
      begun = false,
      timer: ReturnType<typeof setTimeout>,
      idle = 0;
    async function start() {
      const { Showroom } = await import("../../lib/showroom/scene");
      if (dead) return;
      try {
        const next = new Showroom();
        await next.ready;
        if (!dead) await next.prepare(latest.current.build).catch(() => {});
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
        if (entries.some((entry) => entry.isIntersecting)) begin();
      },
      { rootMargin: "600px" },
    );
    function wait() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (window.requestIdleCallback) idle = window.requestIdleCallback(begin, { timeout: 4000 });
        else begin();
      }, 2500);
    }
    function stopWaiting() {
      observer.disconnect();
      clearTimeout(timer);
      if (idle) window.cancelIdleCallback(idle);
      window.removeEventListener("scroll", wait);
    }
    function begin() {
      if (begun || dead) return;
      begun = true;
      stopWaiting();
      start().catch(() => setEngine("failed"));
    }
    if (canvas.current) observer.observe(canvas.current);
    window.addEventListener("scroll", wait, { passive: true });
    wait();
    return () => {
      dead = true;
      stopWaiting();
      room.current?.dispose();
      room.current = null;
    };
  }, []);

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
      context.font = `700 ${size}px ${getComputedStyle(document.body).fontFamily}`;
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
      const small = document.createElement("canvas");
      small.width = 720;
      small.height = Math.round((720 * node.height) / node.width);
      const context = small.getContext("2d");
      if (!context) return null;
      context.fillStyle = latest.current.ambience === "dusk" ? "#171914" : "#e4ded0";
      context.fillRect(0, 0, small.width, small.height);
      context.drawImage(node, 0, 0, small.width, small.height);
      return small.toDataURL("image/jpeg", 0.86);
    },
  }));

  // A trackpad pinch (or Ctrl + wheel) zooms; a plain wheel still scrolls the page.
  // Two fingers on the model resize it and never drag the page along.
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    function wheel(event: WheelEvent) {
      if (!event.ctrlKey) return;
      event.preventDefault();
      // A mouse wheel reports far larger steps than a trackpad.
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1;
      const factor = Math.exp(-clamp(event.deltaY * unit, -40, 40) / 220);
      const now = latest.current;
      if (now.photo) live.current.placement = resizeBy(live.current.placement ?? now.placement, factor);
      else live.current.view = zoomBy(live.current.view ?? now.view, factor);
      redraw.current();
      clearTimeout(wheeling.current);
      wheeling.current = setTimeout(() => {
        wheeling.current = undefined;
        commit(live.current, latest.current);
      }, 160);
    }
    function touch(event: TouchEvent) {
      if (event.touches.length > 1 && event.cancelable) event.preventDefault();
    }
    node.addEventListener("wheel", wheel, { passive: false });
    node.addEventListener("touchmove", touch, { passive: false });
    return () => {
      clearTimeout(wheeling.current);
      node.removeEventListener("wheel", wheel);
      node.removeEventListener("touchmove", touch);
    };
  }, []);

  /** Restart the gesture from where the fingers are now. */
  function anchor(moved: boolean) {
    const points = [...pointers.current.values()];
    const x = points.reduce((sum, point) => sum + point.x, 0) / points.length,
      y = points.reduce((sum, point) => sum + point.y, 0) / points.length;
    const spread = points.length > 1 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0;
    const view = live.current.view ?? latest.current.view,
      placement = live.current.placement ?? latest.current.placement;
    gesture.current = { view, placement, x, y, spread, moved };
    flick.current = { yaw: view.yaw, at: 0, speed: 0 };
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
      if (now.photo) live.current.placement = resizeBy(start.placement, factor);
      else live.current.view = zoomBy(start.view, factor);
      redraw.current();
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
      live.current.placement = {
        ...start.placement,
        x: clamp(start.placement.x + (100 * dx) / (now.photo.width * fit), 0, 100),
        y: clamp(start.placement.y + (100 * dy) / (now.photo.height * fit), 0, 100),
      };
    } else {
      const view = {
        ...start.view,
        yaw: clamp(start.view.yaw - (dx * 180) / width, -180, 180),
        pitch: clamp(start.view.pitch + (dy * 70) / height, -10, 55),
      };
      live.current.view = view;
      const last = flick.current,
        passed = event.timeStamp - last.at;
      flick.current = {
        yaw: view.yaw,
        at: event.timeStamp,
        speed: last.at && passed > 0 ? (last.speed + (view.yaw - last.yaw) / passed) / 2 : 0,
      };
    }
    redraw.current();
  }

  function up(event: PointerEvent<HTMLCanvasElement>) {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size) return anchor(true);
    // A quick swipe lets the model glide on a little after the finger lifts.
    const { at, speed } = flick.current,
      view = live.current.view;
    if (view && event.type === "pointerup" && event.timeStamp - at < 70 && !matchMedia(reducedQuery).matches)
      live.current.view = { ...view, yaw: clamp(view.yaw + clamp(speed * 90, -24, 24), -180, 180) };
    commit(live.current, latest.current);
    redraw.current();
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
        <i className="viewer-blade" ref={blade} aria-hidden="true" />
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
            {/* The crowning ornament takes the place of the tips beneath it. */}
            {!underCrest(build, id) && (
              <Toggle label="Vrh" checked={member.tip ?? build.tip !== "none"} onChange={(tip) => onChange({ tip })} />
            )}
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
