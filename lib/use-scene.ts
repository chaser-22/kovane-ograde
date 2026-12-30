"use client";

import { useEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import { useReducedMotion } from "./motion";

export type SceneFrame = {
  /** 0 → 1 while the section's sticky stage is pinned. */
  progress: number;
  time: number;
  dt: number;
  /** Pointer, -1 → 1 from the viewport centre. */
  x: number;
  y: number;
};

export type LiveScene = {
  canvas: HTMLCanvasElement;
  ready: Promise<unknown>;
  /** Any slow setting-up, done before the canvas is shown. */
  prepare?(width: number, height: number): Promise<unknown>;
  resize(width: number, height: number): void;
  render(frame: SceneFrame): void;
  dispose(): void;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const maxPixels = 3_200_000;

/**
 * Lazily builds a WebGL scene as its section approaches, renders it only while
 * visible, and drives both the scene and the DOM from the same damped scroll value.
 */
export function useScene({
  section,
  host,
  create,
  onFrame,
  still = false,
  ahead,
}: {
  section: RefObject<HTMLElement | null>;
  host: RefObject<HTMLElement | null>;
  create: () => Promise<LiveScene>;
  onFrame?: (frame: SceneFrame) => void;
  /** The scene holds still for reduced motion by itself, so it may still be shown. */
  still?: boolean;
  /** Build this long (ms) after mounting, at a quiet moment, not in the middle of a scroll. */
  ahead?: number;
}) {
  const reduced = useReducedMotion() && !still;
  const callback = useRef(onFrame);
  useEffect(() => {
    callback.current = onFrame;
  });

  useEffect(() => {
    const node = section.current,
      stage = host.current;
    if (!node || !stage) return;
    // Reduced motion and missing WebGL both fall back to the section's still layout.
    if (reduced) {
      node.toggleAttribute("data-static", true);
      return () => {
        node.toggleAttribute("data-static", false);
      };
    }
    let scene: LiveScene | undefined,
      dead = false,
      started = false,
      running = false,
      progress = -1,
      x = 0,
      y = 0,
      targetX = 0,
      targetY = 0,
      quality = 1,
      slow = 0,
      frames = 0;

    /** The canvas size in pixels, or null while the stage has no size. */
    function size(): [number, number] | null {
      const width = stage!.clientWidth,
        height = stage!.clientHeight;
      if (!width || !height) return null;
      const ratio =
        Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(maxPixels / (width * height))) * quality;
      return [Math.round(width * ratio), Math.round(height * ratio)];
    }

    function tick(time: number, delta: number) {
      if (!node || !stage) return;
      const dt = Math.min(delta / 1000, 0.05);
      const rect = node.getBoundingClientRect();
      const view = window.innerHeight;
      const target = clamp(-rect.top / Math.max(1, rect.height - view));
      const damp = 1 - Math.exp(-dt * 9);
      progress = progress < 0 ? target : progress + (target - progress) * damp;
      x += (targetX - x) * damp * 0.5;
      y += (targetY - y) * damp * 0.5;
      const frame = { progress, time, dt, x, y };
      callback.current?.(frame);
      const pixels = size();
      if (!scene || !pixels) return;
      // Drop resolution once if the device cannot hold a smooth frame rate.
      // The first second does not count: the page is still arriving.
      if (++frames <= 0) slow = 0;
      else if (delta > 26 && delta < 200) slow++;
      if (frames >= 90) {
        if (slow > 45) quality = Math.max(0.55, quality * 0.82);
        frames = slow = 0;
      }
      scene.resize(...pixels);
      scene.render(frame);
      // Shown only once it holds a finished frame, so the fade starts clean.
      if (!scene.canvas.isConnected) stage.appendChild(scene.canvas);
    }

    function run(active: boolean) {
      if (active === running) return;
      running = active;
      if (active) gsap.ticker.add(tick);
      else gsap.ticker.remove(tick);
    }

    async function start() {
      if (started) return;
      started = true;
      const next = await create();
      await next.ready;
      const pixels = size();
      if (!dead && pixels) await next.prepare?.(...pixels);
      if (dead) {
        next.dispose();
        return;
      }
      frames = -60;
      scene = next;
    }

    const begin = () => void start().catch(() => node.toggleAttribute("data-static", true));
    let idle = 0;
    const later =
      ahead === undefined
        ? 0
        : window.setTimeout(() => {
            if ("requestIdleCallback" in window) idle = requestIdleCallback(begin, { timeout: 2000 });
            else begin();
          }, ahead);
    const near = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) begin();
      },
      { rootMargin: "120% 0px" },
    );
    const visible = new IntersectionObserver(([entry]) => run(entry.isIntersecting));
    near.observe(node);
    visible.observe(node);
    function point(event: PointerEvent) {
      if (event.pointerType !== "mouse") return;
      targetX = (event.clientX / window.innerWidth) * 2 - 1;
      targetY = (event.clientY / window.innerHeight) * 2 - 1;
    }
    window.addEventListener("pointermove", point, { passive: true });

    return () => {
      dead = true;
      window.clearTimeout(later);
      if (idle) cancelIdleCallback(idle);
      near.disconnect();
      visible.disconnect();
      run(false);
      window.removeEventListener("pointermove", point);
      scene?.canvas.remove();
      scene?.dispose();
      node.toggleAttribute("data-static", false);
    };
  }, [section, host, create, reduced, ahead]);
}
