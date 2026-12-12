"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { scrollToSection, setLenis } from "../lib/motion";

/**
 * Page-wide motion, declared in markup:
 * data-split (headline lines), data-rise, data-draw (SVG strokes)
 * and data-magnetic.
 */
export function Motion() {
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);
    const all = (selector: string) => gsap.utils.toArray<HTMLElement>(selector);
    const media = gsap.matchMedia();

    media.add("(prefers-reduced-motion: no-preference)", () => {
      const lenis = new Lenis({ lerp: 0.09 });
      setLenis(lenis);
      lenis.on("scroll", ScrollTrigger.update);
      const raf = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);

      function anchor(event: MouseEvent) {
        if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
        const link = (event.target as Element).closest?.('a[href^="#"]');
        const id = link?.getAttribute("href")?.slice(1);
        if (!id || !document.getElementById(id) || link?.classList.contains("skip-link")) return;
        event.preventDefault();
        scrollToSection(id);
      }
      document.addEventListener("click", anchor);

      // A reload can land halfway down the page: whatever is already on screen
      // (or above it) stays put instead of vanishing and animating in again.
      const ahead = (selector: string) =>
        all(selector).filter((element) => element.getBoundingClientRect().top > window.innerHeight);

      ahead("[data-split]").forEach((element) =>
        SplitText.create(element, {
          type: "lines",
          mask: "lines",
          linesClass: "split",
          autoSplit: true,
          onSplit: (self) =>
            gsap.from(self.lines, {
              yPercent: 112,
              duration: 1.35,
              ease: "expo.out",
              stagger: 0.1,
              scrollTrigger: { trigger: element, start: "top 88%", once: true },
            }),
        }),
      );
      ahead("[data-rise]").forEach((element) =>
        gsap.from(element, {
          y: 44,
          opacity: 0,
          duration: 1.2,
          ease: "power3.out",
          scrollTrigger: { trigger: element, start: "top 92%", once: true },
        }),
      );
      // Drawn in its own time once seen, so it is never left half finished.
      ahead("[data-draw]").forEach((element) =>
        gsap.from(element.querySelectorAll("[data-stroke]"), {
          drawSVG: 0,
          duration: 1.1,
          ease: "power1.inOut",
          stagger: 0.035,
          scrollTrigger: { trigger: element, start: "top 85%", once: true },
        }),
      );
      void document.fonts.ready.then(() => ScrollTrigger.refresh());

      return () => {
        document.removeEventListener("click", anchor);
        gsap.ticker.remove(raf);
        lenis.destroy();
        setLenis(null);
      };
    });

    media.add("(pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
      const cleanups = all("[data-magnetic]").map((element) => {
        const x = gsap.quickTo(element, "x", { duration: 0.5, ease: "power3" }),
          y = gsap.quickTo(element, "y", { duration: 0.5, ease: "power3" });
        const move = (event: PointerEvent) => {
          const box = element.getBoundingClientRect();
          x((event.clientX - box.x - box.width / 2) * 0.18);
          y((event.clientY - box.y - box.height / 2) * 0.28);
        };
        const leave = () => {
          x(0);
          y(0);
        };
        element.addEventListener("pointermove", move);
        element.addEventListener("pointerleave", leave);
        return () => {
          element.removeEventListener("pointermove", move);
          element.removeEventListener("pointerleave", leave);
        };
      });
      return () => cleanups.forEach((cleanup) => cleanup());
    });

    return () => media.revert();
  }, []);
  return null;
}
