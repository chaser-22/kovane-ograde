"use client";

import { useRef } from "react";
import { useEntrance, type SceneFrame } from "../lib/entrance/use-entrance";
import { Arrow } from "./Brand";

// The still for this shape of screen is wanted before anything else.
const stills = [
  ["entrance", "(min-aspect-ratio: 1231/1000)"],
  ["entrance-tablet", "(min-aspect-ratio: 601/1000) and (max-aspect-ratio: 123/100)"],
  ["entrance-mobile", "(max-aspect-ratio: 3/5)"],
];

async function createEntrance() {
  const { EntranceScene } = await import("../lib/entrance/entrance");
  return new EntranceScene();
}

/** The opening: scrolling swings the gate open and walks through it to the house. */
export function Entrance() {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  useEntrance({
    section,
    host,
    create: createEntrance,
    onFrame: ({ progress }: SceneFrame) => {
      const node = section.current!;
      node.style.setProperty("--p", progress.toFixed(4));
      node.dataset.phase = progress < 0.2 ? "closed" : progress < 0.72 ? "opening" : "inside";
    },
  });

  return (
    <section className="entrance" ref={section} data-phase="closed" aria-labelledby="hero-title">
      {stills.map(([name, media]) => (
        <link key={name} rel="preload" as="image" href={`/showroom/${name}.webp`} media={media} fetchPriority="high" />
      ))}
      {/* The 3D scene's two pictures, fetched while its code is still on the way. */}
      {["villa-hd", "limestone"].map((name) => (
        <link
          key={name}
          rel="preload"
          as="image"
          href={`/showroom/${name}.webp`}
          media="(prefers-reduced-motion: no-preference)"
          crossOrigin="anonymous"
        />
      ))}
      <div className="entrance-stage">
        <div
          className="entrance-view"
          ref={host}
          role="img"
          aria-label="Konceptualni prikaz: kovana kapija ispred kamene vile na jadranskoj obali"
        />
        <div className="entrance-title">
          <p className="eyebrow">Ograde · Kapije · Kovani namještaj</p>
          <h1 id="hero-title">
            <span className="line">
              <span>Prvi utisak</span>
            </span>{" "}
            <span className="line">
              <em>počinje na kapiji.</em>
            </span>
          </h1>
        </div>
        <p className="entrance-arrival">
          Iza kapije <em>počinje dom.</em>
        </p>
        <div className="entrance-foot">
          <p>Izrada po mjeri i stručan dizajn, od prve linije do posljednjeg detalja.</p>
          <div className="entrance-actions">
            <a className="button button-light" href="#radovi">
              Pogledajte radove <Arrow />
            </a>
            <a className="button button-ghost" href="#kontakt">
              Zatražite ponudu
            </a>
          </div>
          <span className="entrance-note">Konceptualni prikaz</span>
        </div>
        <span className="scroll-cue" aria-hidden="true">
          Listajte za otvaranje <i />
        </span>
      </div>
    </section>
  );
}
