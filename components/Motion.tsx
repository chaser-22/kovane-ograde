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
 * data-split (headline lines), data-words (scroll-lit words), data-rise,
 * data-draw (SVG strokes), data-parallax, data-open (gate-like reveal),
 * data-marquee and data-magnetic.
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

      all("[data-split]").forEach((element) =>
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
      all("[data-words]").forEach((element) =>
        SplitText.create(element, {
          type: "words",
          autoSplit: true,
          onSplit: (self) =>
            gsap.fromTo(
              self.words,
              { opacity: 0.1 },
              {
                opacity: 1,
                ease: "none",
                stagger: 0.12,
                scrollTrigger: { trigger: element, start: "top 82%", end: "bottom 52%", scrub: true },
              },
            ),
        }),
      );
      all("[data-rise]").forEach((element) =>
        gsap.from(element, {
          y: 44,
          opacity: 0,
          duration: 1.2,
          ease: "power3.out",
          scrollTrigger: { trigger: element, start: "top 92%", once: true },
        }),
      );
      all("[data-draw]").forEach((element) =>
        gsap.from(element.querySelectorAll("[data-stroke]"), {
          drawSVG: 0,
          ease: "none",
          stagger: 0.035,
          scrollTrigger: { trigger: element, start: "top 85%", end: "center 45%", scrub: true },
        }),
      );
      all("[data-parallax]").forEach((element) => {
        const amount = Number(element.dataset.parallax) || 8;
        gsap.fromTo(
          element,
          { yPercent: -amount },
          {
            yPercent: amount,
            ease: "none",
            scrollTrigger: { trigger: element.parentElement, start: "top bottom", end: "bottom top", scrub: true },
          },
        );
      });
      all("[data-open]").forEach((element) =>
        gsap.fromTo(
          element,
          { clipPath: "inset(14% 50% 14% 50%)" },
          {
            clipPath: "inset(0% 0% 0% 0%)",
            ease: "none",
            scrollTrigger: { trigger: element, start: "top 85%", end: "top 8%", scrub: true },
          },
        ),
      );
      all("[data-marquee]").forEach((element) => {
        const loop = gsap.to(element, { xPercent: -50, duration: 38, ease: "none", repeat: -1 });
        const settle = gsap.to(loop, { timeScale: 1, duration: 0.8, paused: true });
        ScrollTrigger.create({
          trigger: element,
          start: "top bottom",
          end: "bottom top",
          onToggle: (self) => (self.isActive ? loop.resume() : loop.pause()),
          // The band speeds up with the scroll, then settles.
          onUpdate: (self) => {
            loop.timeScale(1 + Math.min(5, Math.abs(self.getVelocity()) / 350));
            settle.invalidate().restart();
          },
        });
      });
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
