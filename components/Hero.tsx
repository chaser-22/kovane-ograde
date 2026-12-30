"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef } from "react";
import type { GateScene } from "../lib/forge/scene";
import { useScene, type SceneFrame } from "../lib/use-scene";
import { Arrow } from "./Brand";

/** Which words belong to this much scrolling; -1 is the pause between two. */
function chapter(progress: number) {
  if (progress < 0.1) return 0;
  if (progress < 0.17) return -1;
  if (progress < 0.46) return 1;
  if (progress < 0.52) return -1;
  if (progress < 0.72) return 2;
  if (progress < 0.87) return -1;
  return 3;
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const steps = ["Crtež", "Željezo", "Vaš dom"];

export function Hero() {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const width = useRef<HTMLSpanElement>(null);
  const height = useRef<HTMLSpanElement>(null);
  const photo = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const shown = useRef(-1);

  const create = useCallback(async () => {
    const { GateScene } = await import("../lib/forge/scene");
    const scene: GateScene = new GateScene();
    scene.setLabels(width.current, height.current);
    return scene;
  }, []);

  const onFrame = useCallback(({ progress }: SceneFrame) => {
    const node = section.current;
    if (!node) return;
    const stage = String(chapter(progress));
    if (node.dataset.stage !== stage) node.dataset.stage = stage;
    const step = String(progress < 0.1 ? 0 : progress < 0.8 ? 1 : 2);
    if (node.dataset.step !== step) node.dataset.step = step;
    if (bar.current) bar.current.style.transform = `scaleX(${progress.toFixed(4)})`;
    // Through the doorway the photograph opens out to fill the screen.
    const open = smooth(0.74, 0.9, progress);
    if (photo.current && Math.abs(open - shown.current) > 0.0005) {
      shown.current = open;
      const rest = 1 - open;
      photo.current.style.clipPath = `inset(${(rest * 30).toFixed(2)}% ${(rest * 36).toFixed(2)}%)`;
      photo.current.style.opacity = String(Math.max(0.001, Math.min(1, open * 2.4)));
      photo.current.style.setProperty("--zoom", (1 + rest * 0.16).toFixed(4));
    }
  }, []);

  useScene({ section, host, create, onFrame });

  // Decoded ahead of time, so that the doorway opens without a hitch.
  useEffect(() => {
    void photo.current?.querySelector("img")?.decode().catch(() => {});
  }, []);

  return (
    <section ref={section} className="hero" data-stage="0" data-step="0" aria-labelledby="hero-title">
      <div className="hero-stage">
        <div className="hero-canvas" ref={host} aria-hidden="true" />
        <span className="hero-measure" ref={width} aria-hidden="true">
          <em>vaša širina</em>
        </span>
        <span className="hero-measure hero-measure-tall" ref={height} aria-hidden="true">
          <em>vaša visina</em>
        </span>
        <div className="hero-photo" ref={photo} aria-hidden="true">
          <Image src="/hero/01.webp" alt="" fill sizes="100vw" loading="eager" />
        </div>

        <div className="hero-chapter hero-intro">
          <p className="eyebrow">Monte Kov · Danilovgrad</p>
          <h1 id="hero-title">
            Kovano <em>po mjeri.</em>
          </h1>
          <p>Kapije, ograde, stepeništa i kovani namještaj. Izrada po mjeri i stručan dizajn.</p>
          <div className="hero-actions">
            <a className="button button-solid" href="#radovi">
              Pogledajte radove <Arrow />
            </a>
            <a className="button button-line" href="#kontakt">
              Zatražite ponudu
            </a>
          </div>
        </div>

        <div className="hero-chapter hero-below hero-iron">
          <h2>
            Od crteža <em>do željeza.</em>
          </h2>
          <p>Najprije linija, po mjeri vašeg ulaza. Zatim kovani profil.</p>
        </div>
        <div className="hero-chapter hero-below hero-open">
          <h2>
            Otvorite <em>kapiju.</em>
          </h2>
          <p>Prvi utisak počinje ovdje.</p>
        </div>
        <div className="hero-chapter hero-arrive">
          <h2>
            Do vašeg <em>doma.</em>
          </h2>
          <p>Ovo je fotografija našeg rada. Ima ih još.</p>
          <a className="button button-paper" href="#usluge">
            Šta sve kujemo <Arrow />
          </a>
        </div>

        <div className="hero-foot">
          <ol aria-hidden="true">
            {steps.map((name, i) => (
              <li key={name}>
                <small>0{i + 1}</small>
                {name}
              </li>
            ))}
          </ol>
          <span>3D ilustracija</span>
          <i ref={bar} aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
