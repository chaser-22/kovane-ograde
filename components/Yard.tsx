"use client";

import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useReducedMotion } from "../lib/motion";
import { useScene } from "../lib/use-scene";
import { categories, type Category } from "../lib/works";
import type { View, YardScene } from "../lib/yard/scene";
import { Arrow } from "./Brand";

const overview = "Izaberite vrstu rada i model će vam pokazati gdje joj je mjesto.";

const views: { id: View; name: string }[] = [{ id: "pregled", name: "Cijela kuća" }, ...categories];

/** A model house; each kind of ironwork on it leads to the real work of that kind. */
export function Yard({ onPick }: { onPick: (category: Category) => void }) {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<YardScene | null>(null);
  const hand = useRef<{ x: number; y: number; at: number } | null>(null);
  const chosen = useRef<View>("pregled");
  const [view, setView] = useState<View>("pregled");
  const reduced = useReducedMotion();

  const create = useCallback(async () => {
    const { YardScene } = await import("../lib/yard/scene");
    const next = new YardScene(reduced);
    next.setView(chosen.current);
    return (scene.current = next);
  }, [reduced]);

  // Built behind the loading screen: setting it up later would stall a scroll
  // through the gate.
  useScene({ section, host, create, ahead: 0 });

  function show(next: View) {
    chosen.current = next;
    setView(next);
    scene.current?.setView(next);
  }

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.button) return;
    hand.current = { x: event.clientX, y: event.clientY, at: event.timeStamp };
    event.currentTarget.setPointerCapture(event.pointerId);
    scene.current?.grab();
  }
  function move(event: PointerEvent) {
    const from = hand.current;
    if (!from) return;
    // A finger moving up and down scrolls the page, so only a mouse tilts the model.
    const dy = event.pointerType === "mouse" ? event.clientY - from.y : 0;
    scene.current?.drag(event.clientX - from.x, dy, (event.timeStamp - from.at) / 1000);
    hand.current = { x: event.clientX, y: event.clientY, at: event.timeStamp };
  }
  function up(event: PointerEvent) {
    if (!hand.current) return;
    scene.current?.release(event.timeStamp - hand.current.at > 100);
    hand.current = null;
  }
  function keys(event: KeyboardEvent) {
    const by: Record<string, [number, number]> = {
      ArrowLeft: [-0.25, 0],
      ArrowRight: [0.25, 0],
      ArrowUp: [0, 0.12],
      ArrowDown: [0, -0.12],
    };
    if (!by[event.key]) return;
    event.preventDefault();
    scene.current?.nudge(...by[event.key]);
  }

  return (
    <section ref={section} className="yard" aria-labelledby="yard-title">
      <div className="shell yard-grid">
        <div className="yard-head">
          <p className="eyebrow">Gdje šta ide</p>
          <h2 id="yard-title" data-split>
            Jedna kuća, <em>sve što kujemo.</em>
          </h2>
        </div>

        <figure className="yard-model">
          <div
            className="yard-canvas"
            ref={host}
            tabIndex={0}
            role="group"
            aria-label="3D model kuće. Strelicama ga okrećete."
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={keys}
          />
          <figcaption>3D ilustracija · povucite da okrenete model</figcaption>
        </figure>

        <div className="yard-panel">
          <div className="yard-tabs" role="group" aria-label="Vrsta rada">
            {views.map((item, i) => (
              <button key={item.id} type="button" aria-pressed={view === item.id} onClick={() => show(item.id)}>
                <small aria-hidden="true">0{i + 1}</small>
                {item.name}
              </button>
            ))}
          </div>
          <div className="yard-card" key={view}>
            <p>{view === "pregled" ? overview : categories.find((item) => item.id === view)!.text}</p>
            {view !== "pregled" && (
              <button type="button" className="text-link" onClick={() => onPick(view)}>
                Pogledajte ove radove <Arrow />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
