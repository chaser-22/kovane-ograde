"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../lib/motion";
import { useScene } from "../lib/use-scene";
import { categories } from "../lib/works";
import type { YardScene } from "../lib/yard/scene";

const stops = [
  { id: "pregled", name: "Cijela kuća", text: "Listajte i obiđite sve što kujemo za jedan dom." },
  ...categories,
];

/** A model house toured by scrolling: the camera visits each kind of ironwork in turn. */
export function Yard() {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<YardScene | null>(null);
  const station = useRef(0);
  const [at, setAt] = useState(0);
  const reduced = useReducedMotion();

  const create = useCallback(async () => {
    const { YardScene } = await import("../lib/yard/scene");
    const next = new YardScene(reduced);
    next.setStation(station.current);
    return (scene.current = next);
  }, [reduced]);

  // Built behind the loading screen: setting it up later would stall a scroll
  // through the gate.
  useScene({ section, host, create, ahead: 0 });

  useEffect(() => {
    const node = section.current;
    if (!node) return;
    function follow() {
      const rect = node!.getBoundingClientRect();
      // With reduced motion the model stands still and every stop is listed.
      const progress = reduced
        ? 0
        : Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height - window.innerHeight)));
      station.current = progress * (stops.length - 1);
      node!.style.setProperty("--p", progress.toFixed(4));
      scene.current?.setStation(station.current);
      setAt(Math.round(station.current));
    }
    follow();
    window.addEventListener("scroll", follow, { passive: true });
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow);
      window.removeEventListener("resize", follow);
    };
  }, [reduced]);

  return (
    <section ref={section} className="yard" aria-labelledby="yard-title">
      <div className="yard-stage">
        <div className="shell yard-grid">
          <div className="yard-head">
            <p className="eyebrow">Gdje šta ide</p>
            <h2 id="yard-title">
              Jedna kuća, <em>sve što kujemo.</em>
            </h2>
          </div>

          <figure className="yard-model">
            <div
              className="yard-canvas"
              ref={host}
              role="img"
              aria-label="3D model kuće sa kovanom kapijom, ogradama, stepeništem i namještajem"
            />
            <figcaption>3D ilustracija</figcaption>
          </figure>

          <div className="yard-panel">
            <ol className="yard-stops">
              {stops.map((stop, i) => (
                <li key={stop.id} data-on={i === at || undefined}>
                  <small aria-hidden="true">
                    0{i + 1} / 0{stops.length}
                  </small>
                  <h3>{stop.name}</h3>
                  <p>{stop.text}</p>
                </li>
              ))}
            </ol>
            <div className="yard-progress" aria-hidden="true">
              <i />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
