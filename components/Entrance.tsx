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
      last = "";
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function update() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!node || !journey || !room) return;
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
        const key = [w, h, progress].join("/");
        if (key === last || reduced.matches || !w || !h) return;
        room.drawEntrance(w, h, progress);
        last = key;
        node.dataset.progress = String(progress);
      });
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
      update();
    }
    function refresh() {
      void init().catch(() => {});
      update();
    }
    const observer = new ResizeObserver(update);
    observer.observe(node);
    refresh();
    window.addEventListener("scroll", update, { passive: true });
    reduced.addEventListener("change", refresh);
    return () => {
      dead = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      reduced.removeEventListener("change", refresh);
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
          />
          <figcaption>
            <span>Rezidencija na Jadranu · Koncept</span>
            <span>Listajte za otvaranje ↓</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
