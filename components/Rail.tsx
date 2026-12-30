"use client";

import Image from "next/image";
import { useEffect, useRef, type PointerEvent } from "react";
import gsap from "gsap";
import { useReducedMotion } from "../lib/motion";
import { hangPlates } from "../lib/swing";
import { workSrc, type Work } from "../lib/works";

/** The photographs hung in a row from a forged rod, to be pulled along by hand. */
export function Rail({ list, onOpen }: { list: readonly Work[]; onOpen: (index: number) => void }) {
  const scroller = useRef<HTMLUListElement>(null);
  const progress = useRef<HTMLElement>(null);
  const physics = useRef<ReturnType<typeof hangPlates> | null>(null);
  const hand = useRef({ held: false, from: 0, start: 0, x: 0, at: 0, speed: 0, moved: 0 });
  const reduced = useReducedMotion();

  useEffect(() => {
    const node = scroller.current;
    if (!node) return;
    node.scrollLeft = 0;
    physics.current = reduced ? null : hangPlates(node, [...node.querySelectorAll<HTMLElement>(".swing")]);
    let running = false;
    function tick(_: number, delta: number) {
      const dt = Math.min(delta / 1000, 0.033);
      const s = hand.current;
      // After a flick the rail runs on and slows.
      if (!s.held && Math.abs(s.speed) > 8 && !reduced) {
        node!.scrollLeft += s.speed * dt;
        s.speed *= Math.exp(-dt * 3.4);
      }
      physics.current?.step(dt);
    }
    function mark() {
      const room = node!.scrollWidth - node!.clientWidth;
      if (progress.current) progress.current.style.transform = `scaleX(${room > 0 ? node!.scrollLeft / room : 1})`;
    }
    const seen = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting === running) return;
      running = entry.isIntersecting;
      if (running) gsap.ticker.add(tick);
      else gsap.ticker.remove(tick);
    });
    seen.observe(node);
    mark();
    node.addEventListener("scroll", mark, { passive: true });
    return () => {
      seen.disconnect();
      gsap.ticker.remove(tick);
      node.removeEventListener("scroll", mark);
    };
  }, [list, reduced]);

  function down(event: PointerEvent) {
    const node = scroller.current;
    // A finger scrolls the rail natively; only the mouse needs help.
    Object.assign(hand.current, { moved: 0, speed: 0 });
    if (!node || event.pointerType !== "mouse" || event.button) return;
    Object.assign(hand.current, { held: true, from: event.clientX, start: node.scrollLeft, x: event.clientX, at: event.timeStamp });
  }
  function move(event: PointerEvent<HTMLUListElement>) {
    const s = hand.current,
      node = scroller.current;
    if (event.pointerType !== "mouse" || !node) return;
    const plate = (event.target as Element).closest<HTMLElement>("li");
    if (plate) physics.current?.brush(Number(plate.dataset.index), event.movementX * 0.12);
    if (!s.held) return;
    s.moved = Math.max(s.moved, Math.abs(event.clientX - s.from));
    if (s.moved > 6 && !node.hasPointerCapture(event.pointerId)) node.setPointerCapture(event.pointerId);
    node.scrollLeft = s.start - (event.clientX - s.from);
    const speed = ((s.x - event.clientX) * 1000) / Math.max(8, event.timeStamp - s.at);
    s.speed = s.speed * 0.6 + speed * 0.4;
    s.x = event.clientX;
    s.at = event.timeStamp;
  }
  function up(event: PointerEvent) {
    const s = hand.current;
    if (s.held && event.timeStamp - s.at > 120) s.speed = 0;
    s.held = false;
  }
  function step(by: number) {
    const node = scroller.current;
    if (!node) return;
    hand.current.speed = 0;
    node.scrollBy({ left: by * node.clientWidth * 0.7, behavior: reduced ? "auto" : "smooth" });
  }

  return (
    <div className="rail">
      <div className="rail-rod" aria-hidden="true" />
      <ul
        ref={scroller}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        data-cursor="Povucite"
        data-lenis-prevent-horizontal
      >
        {list.map((work, i) => (
          <li
            key={work.id}
            data-index={i}
            style={{ "--ratio": Math.min(1.34, Math.max(0.74, work.width / work.height)) } as React.CSSProperties}
          >
            <div className="swing">
              <button
                type="button"
                onClick={() => {
                  if (hand.current.moved <= 6) onOpen(i);
                }}
              >
                <Image
                  src={workSrc(work.id)}
                  alt={work.alt}
                  fill
                  sizes="(max-width: 700px) 70vw, 460px"
                  draggable={false}
                />
              </button>
            </div>
          </li>
        ))}
      </ul>
      <div className="rail-foot shell">
        <button type="button" aria-label="Pomjerite šinu ulijevo" onClick={() => step(-1)}>
          ←
        </button>
        <span aria-hidden="true">
          <i ref={progress} />
        </span>
        <button type="button" aria-label="Pomjerite šinu udesno" onClick={() => step(1)}>
          →
        </button>
      </div>
    </div>
  );
}
