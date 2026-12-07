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
