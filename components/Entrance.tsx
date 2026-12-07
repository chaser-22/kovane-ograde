"use client";

import { useEffect, useRef } from "react";
import type { Showroom } from "../lib/showroom/scene";

import { Brand } from "./Portfolio";

export function Header() {
  const menu = useRef<HTMLDetailsElement>(null);

  function closeMenu() {
    if (menu.current) menu.current.open = false;
  }

  return (
    <header className="header">
      <div className="shell header-inner">
        <Brand />
        <nav className="desktop-nav" aria-label="Glavna navigacija">
          <a href="#radovi">Radovi</a>
          <a href="#izrada">Izrada</a>
          <a href="#studio">Studio</a>
          <a href="#kontakt">Kontakt</a>
        </nav>
        <a className="header-cta" href="#kontakt">
          Zatražite ponudu{" "}
          <span aria-hidden="true" className="arrow-diagonal" />
        </a>
        <details
          className="mobile-menu"
          ref={menu}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              closeMenu();
              menu.current?.querySelector("summary")?.focus();
            }
          }}
        >
          <summary>
            Meni <span aria-hidden="true">☰</span>
          </summary>
          <nav aria-label="Mobilna navigacija">
            <a href="#radovi" onClick={closeMenu}>
              Radovi
            </a>
            <a href="#izrada" onClick={closeMenu}>
              Izrada
            </a>
            <a href="#studio" onClick={closeMenu}>
              Studio
            </a>
            <a href="#kontakt" onClick={closeMenu}>
              Kontakt i ponuda
            </a>
          </nav>
        </details>
      </div>
    </header>
  );
}

export function CinematicHero() {
  const stage = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = host.current,
      journey = stage.current;
    if (!node || !journey) return;
    let room: Showroom | undefined,
      dead = false,
      frame = 0,
      visible = false,
      lastPaint = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function draw(now: number) {
      frame = 0;
      if (dead || !node || !journey || !room || !visible || reduced.matches || document.hidden) return;
      if (now - lastPaint >= 40) {
        const bounds = journey.getBoundingClientRect();
        const progress = Math.min(
          1,
          Math.max(
            0,
            -bounds.top /
              Math.max(1, bounds.height - journey.children[0].clientHeight),
          ),
        );
        const pixelRatio = Math.min(devicePixelRatio, 2,
          Math.sqrt(5_000_000 / (node.clientWidth * node.clientHeight)));
        const w = Math.round(node.clientWidth * pixelRatio);
        const h = Math.round(node.clientHeight * pixelRatio);
        if (w && h) {
          room.drawEntrance(w, h, progress, now / 1000);
          node.dataset.progress = String(progress);
          lastPaint = now;
        }
      }
      frame = requestAnimationFrame(draw);
    }
    function update() {
      lastPaint = 0;
      if (!frame && visible && !reduced.matches && !document.hidden) {
        frame = requestAnimationFrame(draw);
      }
    }
    async function init() {
      if (reduced.matches || room) return;
      const [{ Showroom }, { signature }] = await Promise.all([
        import("../lib/showroom/scene"),
        import("../lib/showroom/forge"),
      ]);
      if (dead || room || reduced.matches) return;
      room = new Showroom(true);
      await room.ready;
      if (dead) return;
      room.setDesign(signature);
      room.renderer.domElement.style.removeProperty("display");
      node!.appendChild(room.renderer.domElement);
      node!.dataset.webgl = "true";
      update();
    }
    function refresh() {
      void init().catch(() => {});
      if (reduced.matches) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      update();
    }
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      node.dataset.visible = String(visible);
      if (!visible) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        update();
      }
    });
    visibility.observe(journey);
    const observer = new ResizeObserver(update);
    observer.observe(node);
    refresh();
    window.addEventListener("scroll", update, { passive: true });
    reduced.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", update);
    return () => {
      dead = true;
      visibility.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      reduced.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", update);
      room?.renderer.domElement.remove();
      room?.dispose();
    };
  }, []);
  return (
    <section className="salon-journey" ref={stage} aria-labelledby="hero-title">
      <div className="salon-opening">
        <div className="salon-copy">
          <p className="eyebrow">Arhitektonski metal · Crna Gora</p>
          <h1 id="hero-title">
            Prvi utisak počinje <em>na kapiji.</em>
          </h1>
          <p>Kapije i ograde, izrađene po vašoj mjeri.</p>
          <a className="button salon-action" href="#studio">
            Dizajnirajte svoju kapiju ↗
          </a>
        </div>
        <figure>
          <div
            ref={host}
            className="salon-scene"
            role="img"
            aria-label="Kovana kapija ispred kamene vile na jadranskoj obali"
          >
            <span className="wind-branch" aria-hidden="true" />
          </div>
          <figcaption>
            <span>Rezidencija na Jadranu · Koncept</span>
            <span>Listajte za otvaranje ↓</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
