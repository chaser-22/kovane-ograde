"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useReducedMotion } from "../lib/motion";
import { works, workSrc, type Work } from "../lib/works";
import { Viewer } from "./Viewer";

const chosen = ["22", "18", "11", "12", "78", "03", "04", "83", "23", "59", "09", "01", "25", "17"];
const ring = chosen.map((id) => works.find((work) => work.id === id)!);
const slice = 360 / ring.length;

/** Photographs standing in a circle that the visitor spins. */
export function Ring({ onQuote }: { onQuote: (work: Work) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null);
  const wheel = useRef<HTMLUListElement>(null);
  const spin = useRef({ angle: 0, speed: 0, goal: null as number | null, x: 0, at: 0, moved: 0, held: false, over: false });
  const still = useRef(false);

  useEffect(() => {
    still.current = paused || reduced || open !== null;
  }, [paused, reduced, open]);

  useEffect(() => {
    const node = wheel.current,
      area = stage.current;
    if (!node || !area) return;
    const cards = [...node.children] as HTMLElement[];
    let frame = 0,
      before = performance.now();
    function tick(now: number) {
      const dt = Math.min((now - before) / 1000, 0.05);
      before = now;
      const s = spin.current;
      if (s.goal !== null) {
        const left = s.goal - s.angle;
        s.angle += left * (1 - Math.exp(-dt * 7));
        if (Math.abs(left) < 0.05) s.goal = null;
      } else if (!s.held) {
        // A flick runs down to the slow turn the ring rests at.
        const rest = still.current || s.over ? 0 : -4;
        s.speed += (rest - s.speed) * (1 - Math.exp(-dt * 2.2));
        s.angle += s.speed * dt;
      }
      node!.style.setProperty("--turn", `${s.angle}deg`);
      cards.forEach((card, i) => {
        // 1 facing the visitor, 0 side on.
        const facing = Math.max(0, Math.cos(((i * slice + s.angle) * Math.PI) / 180));
        card.style.setProperty("--facing", facing.toFixed(3));
      });
      frame = requestAnimationFrame(tick);
    }
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) {
        before = performance.now();
        frame = requestAnimationFrame(tick);
      }
    });
    seen.observe(area);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  function down(event: PointerEvent) {
    if (event.button) return;
    Object.assign(spin.current, { held: true, x: event.clientX, at: event.timeStamp, moved: 0, speed: 0, goal: null });
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const s = spin.current;
    if (!s.held) return;
    const by = event.clientX - s.x;
    s.x = event.clientX;
    s.moved += Math.abs(by);
    // Capture only once it is a drag, so that a plain click still reaches the card.
    if (s.moved > 6 && !event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.setPointerCapture(event.pointerId);
    s.angle += by * 0.2;
    // Degrees a second, so a flick feels the same however often the mouse reports.
    const speed = (by * 0.2 * 1000) / Math.max(8, event.timeStamp - s.at);
    s.speed = Math.max(-260, Math.min(260, s.speed * 0.6 + speed * 0.4));
    s.at = event.timeStamp;
  }
  function up(event: PointerEvent) {
    const s = spin.current;
    if (s.held && event.timeStamp - s.at > 120) s.speed = 0;
    s.held = false;
  }

  /** Brings a card to the front by the shortest way round. */
  function face(index: number) {
    const s = spin.current;
    const want = -index * slice;
    s.goal = want + Math.round((s.angle - want) / 360) * 360;
    s.speed = 0;
  }
  function turn(by: number) {
    const s = spin.current;
    face(Math.round(-(s.goal ?? s.angle) / slice) + by);
  }
  function keys(event: KeyboardEvent) {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    turn(event.key === "ArrowRight" ? 1 : -1);
  }

  return (
    <section id="prostor" className="ring" data-theme="dark" aria-labelledby="ring-title">
      <div className="ring-head shell">
        <p className="eyebrow">Među radovima</p>
        <h2 id="ring-title" data-split>
          Zavrtite <em>i pogledajte.</em>
        </h2>
      </div>
      <div
        className="ring-stage"
        ref={stage}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerEnter={(event) => (spin.current.over = event.pointerType === "mouse")}
        onPointerLeave={() => (spin.current.over = false)}
        onKeyDown={keys}
        data-cursor="Prevucite"
      >
        <ul ref={wheel} style={{ "--count": ring.length } as React.CSSProperties}>
          {ring.map((work, i) => (
            <li key={work.id} style={{ "--i": i } as React.CSSProperties}>
              <button
                type="button"
                onClick={() => {
                  if (spin.current.moved <= 6) setOpen(i);
                }}
                onFocus={(event) => {
                  if (event.currentTarget.matches(":focus-visible")) face(i);
                }}
              >
                <Image
                  src={workSrc(work.id)}
                  alt={work.alt}
                  fill
                  sizes="(max-width: 700px) 60vw, 320px"
                  draggable={false}
                />
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="ring-controls">
        <button type="button" aria-label="Prethodna" onClick={() => turn(-1)}>
          ←
        </button>
        {!reduced && (
          <button type="button" onClick={() => setPaused(!paused)}>
            {paused ? "Pokrenite" : "Zaustavite"}
          </button>
        )}
        <button type="button" aria-label="Sljedeća" onClick={() => turn(1)}>
          →
        </button>
      </div>
      <Viewer list={ring} at={open} onStep={setOpen} onClose={() => setOpen(null)} onQuote={onQuote} />
    </section>
  );
}
