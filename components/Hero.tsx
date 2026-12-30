"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useReducedMotion } from "../lib/motion";
import { Arrow } from "./Brand";

const slides = [
  { id: "01", label: "Terasa" },
  { id: "06", label: "Kapija" },
  { id: "18", label: "Balkon" },
];

export function Hero() {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (paused || reduced) return;
    const timer = setTimeout(() => setAt((current) => (current + 1) % slides.length), 6500);
    return () => clearTimeout(timer);
  }, [at, paused, reduced]);

  return (
    <section className="hero" data-theme="dark" aria-labelledby="hero-title">
      <div className="hero-photos" aria-hidden="true">
        {slides.map((slide, i) => (
          <Image
            key={slide.id}
            src={`/hero/${slide.id}.webp`}
            alt=""
            fill
            sizes="100vw"
            preload={i === 0}
            data-on={i === at}
          />
        ))}
      </div>
      <div className="shell hero-copy">
        <p className="eyebrow">Monte Kov · Danilovgrad</p>
        <h1 id="hero-title">
          Kovano po mjeri. <em>Vidi se na prvi pogled.</em>
        </h1>
        <p>Kapije, ograde, stepeništa i kovani namještaj iz naše radionice.</p>
        <div className="hero-actions">
          <a className="button button-bronze" href="#radovi" data-magnetic>
            Pogledajte radove <Arrow />
          </a>
          <a className="button button-ghost" href="#kontakt">
            Zatražite ponudu
          </a>
        </div>
      </div>
      {!reduced && (
        <div className="shell hero-controls">
          {slides.map((slide, i) => (
            <button key={slide.id} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>
              {slide.label}
            </button>
          ))}
          <button type="button" className="hero-pause" onClick={() => setPaused(!paused)}>
            {paused ? "Pokrenite" : "Zaustavite"}
          </button>
        </div>
      )}
    </section>
  );
}
