"use client";

import { useEffect, useRef } from "react";
import { GateDrawing } from "./GateDrawing";
import { Brand } from "./Portfolio";

export function Header() {
  const menu = useRef<HTMLDetailsElement>(null);

  function closeMenu() {
    if (menu.current) menu.current.open = false;
  }

  return <header className="header"><div className="shell header-inner">
    <Brand />
    <nav className="desktop-nav" aria-label="Glavna navigacija">
      <a href="#radovi">Radovi</a><a href="#izrada">Izrada</a><a href="#studio">Studio</a><a href="#kontakt">Kontakt</a>
    </nav>
    <a className="header-cta" href="#kontakt">Zatražite ponudu <span aria-hidden="true" className="arrow-diagonal" /></a>
    <details className="mobile-menu" ref={menu} onKeyDown={(event) => {
      if (event.key === "Escape") {
        closeMenu();
        menu.current?.querySelector("summary")?.focus();
      }
    }}>
      <summary>Meni <span aria-hidden="true">☰</span></summary>
      <nav aria-label="Mobilna navigacija">
        <a href="#radovi" onClick={closeMenu}>Radovi</a>
        <a href="#izrada" onClick={closeMenu}>Izrada</a>
        <a href="#studio" onClick={closeMenu}>Studio</a>
        <a href="#kontakt" onClick={closeMenu}>Kontakt i ponuda</a>
      </nav>
    </details>
  </div></header>;
}

export function CinematicHero() {
  const stage = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const journey = element;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function draw() {
      frame = 0;
      const progress = reduced.matches ? 0 : Math.max(0, Math.min(1, -journey.getBoundingClientRect().top / Math.max(1, journey.offsetHeight - (journey.firstElementChild?.clientHeight ?? 0))));
      element?.style.setProperty("--gate-open", String(progress));
    }
    function update() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    draw();
    window.addEventListener("scroll", update, { passive: true });
    reduced.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      reduced.removeEventListener("change", update);
    };
  }, []);

  return <section className="hero-journey" ref={stage} aria-labelledby="hero-title"><div className="hero">
    <div className="hero-scene" aria-hidden="true">
      <svg className="villa-fallback" viewBox="0 0 1000 650" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="sky" x2="0" y2="1"><stop stopColor="#74796e" /><stop offset="1" stopColor="#c7ab82" /></linearGradient>
          <linearGradient id="stone" x2="1" y2="1"><stop stopColor="#a69377" /><stop offset="1" stopColor="#4a4134" /></linearGradient>
          <pattern id="blocks" width="116" height="32" patternUnits="userSpaceOnUse"><path d="M0 0H116M0 16H116M32 0v16m47 0v16" opacity=".3" stroke="#382f25" fill="none" /></pattern>
        </defs>
        <path d="M0 0H1000V650H0Z" fill="url(#sky)" />
        <path d="M0 264 145 171 237 225 348 119 521 256 644 177 790 262 1000 190V650H0Z" fill="#52574c" />
        <path d="M460 650 650 399 808 399 1000 650Z" fill="#a29683" />
        <path d="M490 309 556 209 842 176 958 254 953 464 490 432Z" fill="url(#stone)" />
        <path d="M490 309 556 209 842 176 958 254 953 464 490 432Z" fill="url(#blocks)" />
        <path d="M664 267 794 249V443L664 429Z" fill="#302d26" />
        <path d="M0 321 485 356V530L0 601Z" fill="url(#stone)" />
        <path d="M0 321 485 356V530L0 601Z" fill="url(#blocks)" />
      </svg>
      <div className="hero-photo" />
    </div>
    <div className="hero-gate" aria-hidden="true">
      <GateDrawing design={{ style: "classic", finish: "black", width: 390, height: 220 }} opening />
    </div>
    <div className="shell hero-content">
      <p className="eyebrow"><span /> Kovane Ograde · Montenegro</p>
      <h1 id="hero-title">Prvi utisak počinje<br /><em>na kapiji.</em></h1>
      <p>Jedinstvene ograde i kapije, izrađene po vašoj mjeri.</p>
      <div className="hero-actions">
        <a className="button button-bronze" href="#studio">Dizajnirajte svoju kapiju <span aria-hidden="true" className="arrow-diagonal" /></a>
        <a className="text-link" href="#radovi">Naši radovi <span aria-hidden="true">↓</span></a>
      </div>
    </div>
    <div className="shell hero-bottom"><a href="#iza-kapije"><span aria-hidden="true">↓</span> Pomjerite za otvaranje</a><span>Konceptualni prikaz</span></div>
  </div></section>;
}
