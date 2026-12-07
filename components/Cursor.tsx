"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

/** A small label that follows the mouse over draggable and clickable stages. */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || !matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const x = gsap.quickTo(node, "x", { duration: 0.35, ease: "power3" }),
      y = gsap.quickTo(node, "y", { duration: 0.35, ease: "power3" });
    function move(event: PointerEvent) {
      if (event.pointerType !== "mouse" || !node) return;
      x(event.clientX);
      y(event.clientY);
      const target = (event.target as Element).closest?.("[data-cursor]");
      const label = target?.getAttribute("data-cursor") ?? "";
      if (label) node.firstElementChild!.textContent = label;
      node.dataset.on = String(Boolean(label));
    }
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  return (
    <div className="cursor" ref={ref} aria-hidden="true">
      <span />
    </div>
  );
}
