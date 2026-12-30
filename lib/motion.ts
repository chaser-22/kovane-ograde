"use client";

import { useSyncExternalStore } from "react";
import type Lenis from "lenis";

export const reducedQuery = "(prefers-reduced-motion: reduce)";

let lenis: Lenis | null = null;
export const setLenis = (value: Lenis | null) => {
  lenis = value;
};
export const getLenis = () => lenis;

/** Scroll to a section and move keyboard focus there, on every call. */
export function scrollToSection(id: string, focus?: HTMLElement | null) {
  const target = document.getElementById(id);
  if (!target) return;
  if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
  const heading = focus ?? target;
  if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
  // The first section is the top of the page, above its own sticky stage.
  const top = id === "vrh" ? 0 : target;
  if (lenis) lenis.scrollTo(top, { duration: 1.5, force: true });
  else if (top === 0) window.scrollTo(0, 0);
  else target.scrollIntoView();
}

function subscribe(notify: () => void) {
  const query = matchMedia(reducedQuery);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

export function useReducedMotion() {
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(reducedQuery).matches,
    () => false,
  );
}

/**
 * Makes a change to the page and lets the browser morph from the old picture to
 * the new one. Without support, or with reduced motion, the change just happens.
 */
export function morph(update: () => unknown): Promise<unknown> {
  if (!document.startViewTransition || matchMedia(reducedQuery).matches) return Promise.resolve(update());
  return document.startViewTransition(async () => {
    await update();
  }).finished;
}

/** Waits until a picture can be painted, but never long enough to feel stuck. */
export function decoded(image: HTMLImageElement | null) {
  if (!image) return Promise.resolve();
  return Promise.race([image.decode().catch(() => {}), new Promise((done) => setTimeout(done, 350))]);
}

/** A morph during which the page is marked, so that CSS can name what moves. */
export function morphMarked(mark: string, update: () => unknown) {
  const root = document.documentElement;
  root.dataset.morph = mark;
  return morph(update).finally(() => delete root.dataset.morph);
}
