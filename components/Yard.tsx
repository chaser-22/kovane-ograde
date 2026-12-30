"use client";

import Image from "next/image";
import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useReducedMotion } from "../lib/motion";
import { useScene } from "../lib/use-scene";
import { categories, works, workSrc, type Category, type Work } from "../lib/works";
import type { Hour, View, YardScene } from "../lib/yard/scene";
import { Arrow } from "./Brand";
import { Viewer } from "./Viewer";

const text: Record<View, { title: string; body: string }> = {
  pregled: {
    title: "Jedna kuća, sve što kujemo.",
    body: "Izaberite dio doma i kamera će vas odvesti do njega. Model okrećete mišem ili prstom.",
  },
  kapije: { title: "Kapije", body: "Ulaz koji se prvi vidi: krilne, klizne i pješačke, izrađene po mjeri." },
  ograde: { title: "Ograde", body: "Ritam profila koji uokviruje dvorište, terasu i balkon." },
  stepenista: { title: "Stepeništa", body: "Gelenderi i stepeništa koja se vide iz svakog ugla kuće." },
  namjestaj: {
    title: "Namještaj i detalji",
    body: "Kovane linije i izvan ulaza: namještaj i detalji prema vašoj zamisli.",
  },
};

const views: { id: View; name: string }[] = [{ id: "pregled", name: "Cijela kuća" }, ...categories];
const hours: { id: Hour; name: string }[] = [
  { id: "dan", name: "Dan" },
  { id: "sumrak", name: "Sumrak" },
  { id: "noc", name: "Noć" },
];

/** A model house the visitor walks round; each part leads to the real work of its kind. */
export function Yard({ onPick, onQuote }: { onPick: (category: Category) => void; onQuote: (work: Work) => void }) {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<YardScene | null>(null);
  const markers = useRef<Partial<Record<Category, HTMLElement>>>({});
  const hand = useRef<{ x: number; y: number; at: number } | null>(null);
  const [view, setView] = useState<View>("pregled");
  const [hour, setHour] = useState<Hour>("sumrak");
  const [open, setOpen] = useState<number | null>(null);
  const reduced = useReducedMotion();
  const chosen = useRef({ view, hour });

  const create = useCallback(async () => {
    const { YardScene } = await import("../lib/yard/scene");
    const next = new YardScene(reduced);
    next.setMarkers(markers.current);
    next.setHour(chosen.current.hour);
    next.setView(chosen.current.view);
    return (scene.current = next);
  }, [reduced]);

  useScene({ section, host, create, still: true });

  function show(next: View) {
    chosen.current.view = next;
    setView(next);
    scene.current?.setView(next);
  }
  function light(next: Hour) {
    chosen.current.hour = next;
    setHour(next);
    scene.current?.setHour(next);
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

  const samples = view === "pregled" ? [] : works.filter((work) => work.category === view);

  return (
    <section
      ref={section}
      id="usluge"
      className="yard"
      data-theme="dark"
      data-hour={hour}
      aria-labelledby="yard-title"
    >
      <div className="yard-stage">
        <div className="yard-sky" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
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
          data-cursor="Okrenite"
        />
        <div className="yard-markers">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              data-away=""
              tabIndex={-1}
              ref={(node) => {
                if (node) markers.current[category.id] = node;
              }}
              onClick={() => show(category.id)}
            >
              <span>{category.name}</span>
            </button>
          ))}
        </div>
        <div className="yard-head">
          <p className="eyebrow">Šta radimo</p>
          <h2 id="yard-title" data-split>
            Prošetajte <em>oko kuće.</em>
          </h2>
        </div>
        <div className="yard-hours" role="group" aria-label="Doba dana">
          {hours.map((item) => (
            <button key={item.id} type="button" aria-pressed={hour === item.id} onClick={() => light(item.id)}>
              {item.name}
            </button>
          ))}
        </div>
        <p className="yard-note">3D ilustracija</p>
      </div>

      <div className="yard-panel">
        <div className="yard-tabs" role="group" aria-label="Dio doma">
          {views.map((item) => (
            <button key={item.id} type="button" aria-pressed={view === item.id} onClick={() => show(item.id)}>
              {item.name}
            </button>
          ))}
        </div>
        <div className="yard-card" key={view}>
          <h3>{text[view].title}</h3>
          <p>{text[view].body}</p>
          {view !== "pregled" && (
            <>
              <ul>
                {samples.slice(0, 3).map((work, i) => (
                  <li key={work.id}>
                    <button type="button" onClick={() => setOpen(i)} data-cursor="Otvori">
                      <Image src={workSrc(work.id)} alt={work.alt} fill sizes="130px" />
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="text-link" onClick={() => onPick(view)}>
                Svi naši radovi ove vrste ({samples.length}) <Arrow />
              </button>
            </>
          )}
          <a className="button button-bronze" href="#kontakt">
            Zatražite ponudu <Arrow />
          </a>
        </div>
      </div>

      <ul className="services-promises shell">
        <li data-rise>Izrada po mjeri</li>
        <li data-rise>Stručan dizajn</li>
        <li data-rise>Dugogodišnje iskustvo</li>
      </ul>

      <Viewer list={samples} at={open} onStep={setOpen} onClose={() => setOpen(null)} onQuote={onQuote} />
    </section>
  );
}
