"use client";

import { useEffect, type RefObject } from "react";
import gsap from "gsap";

export type LiveScene = {
  canvas: HTMLCanvasElement;
  /** Any slow setting-up, done before the canvas is shown. */
  prepare(width: number, height: number): Promise<unknown>;
  resize(width: number, height: number): void;
  /** `dt` is the seconds since the last frame. */
  render(dt: number): void;
  dispose(): void;
};

const maxPixels = 3_200_000;

/**
 * Builds a WebGL scene ahead of its section, and renders it only while the
 * section is on screen. Without WebGL the section takes its still layout.
 */
export function useScene({
  section,
  host,
  create,
  ahead,
}: {
  section: RefObject<HTMLElement | null>;
  host: RefObject<HTMLElement | null>;
  create: () => Promise<LiveScene>;
  /** Build this long (ms) after mounting, at a quiet moment, not in the middle of a scroll. */
  ahead?: number;
}) {
  useEffect(() => {
    const node = section.current,
      stage = host.current;
    if (!node || !stage) return;
    let scene: LiveScene | undefined,
      dead = false,
      started = false,
      running = false,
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

    function tick(_time: number, delta: number) {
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
      scene.render(Math.min(delta / 1000, 0.05));
      // Shown only once it holds a finished frame, so the fade starts clean.
      if (!scene.canvas.isConnected) stage!.appendChild(scene.canvas);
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
      const pixels = size();
      if (!dead && pixels) await next.prepare(...pixels);
      if (dead) {
        next.dispose();
        return;
      }
      frames = -60;
      scene = next;
      node!.toggleAttribute("data-ready", true);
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

    return () => {
      dead = true;
      window.clearTimeout(later);
      if (idle) cancelIdleCallback(idle);
      near.disconnect();
      visible.disconnect();
      run(false);
      scene?.canvas.remove();
      scene?.dispose();
      node.toggleAttribute("data-static", false);
      node.toggleAttribute("data-ready", false);
    };
  }, [section, host, create, ahead]);
}
