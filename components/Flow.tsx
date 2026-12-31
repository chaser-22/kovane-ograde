"use client";

import Image from "next/image";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
} from "react";
import { reducedQuery } from "../lib/motion";
import { workSrc, type Work } from "../lib/works";

export type FlowHandle = { jump(index: number): void };

/** How many pictures are kept on each side of the front one. */
const reach = 6;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * The photographs as a ring in depth: one faces the visitor and the rest turn
 * away to each side. Swiping, dragging or the arrows bring the next one round.
 */
export function Flow({
  list,
  onOpen,
  ref,
}: {
  list: readonly Work[];
  onOpen: (index: number, from: HTMLElement) => void;
  ref?: Ref<FlowHandle>;
}) {
  const count = list.length;
  const stage = useRef<HTMLDivElement>(null);
  const [front, setFront] = useState(0);
  const motion = useRef({
    at: 0,
    goal: 0,
    spread: 0,
    opened: 0,
    frame: 0,
    last: 0,
    hand: null as null | { x: number; from: number; id: number; dragging: boolean; speed: number; time: number },
    swallow: false,
  });

  const wrap = useCallback((index: number) => ((index % count) + count) % count, [count]);
  /** How far a picture is from the front, going the shorter way round. */
  const offset = useCallback(
    (index: number) => {
      const d = wrap(index - motion.current.at);
      return d > count / 2 ? d - count : d;
    },
    [wrap, count],
  );

  const paint = useCallback(() => {
    const node = stage.current;
    if (!node) return;
    const items = node.querySelectorAll<HTMLElement>("li");
    const width = items[0]?.offsetWidth ?? 0;
    const spread = motion.current.spread;
    const edge = Math.min(count / 2, reach - 0.5);
    items.forEach((item, i) => {
      const d = offset(i),
        far = Math.abs(d),
        near = Math.min(far, 1),
        side = Math.sign(d),
        rest = Math.max(far - 1, 0);
      // Faded out before it would jump to the other side of the ring.
      const seen = clamp((edge - far) * 2, 0, 1);
      item.style.visibility = seen ? "visible" : "hidden";
      if (!seen) return;
      const x = side * (near * 0.86 + rest * 0.36) * width * spread;
      const z = -(near * 0.55 + rest * 0.16) * width * spread;
      item.style.transform = `translate3d(${x}px, 0, ${z}px) rotateY(${-side * near * 52 * spread}deg)`;
      item.style.opacity = String(seen);
      item.style.zIndex = String(100 - Math.round(far * 10));
      item.style.setProperty("--shade", String(Math.min(0.75, near * 0.36 + rest * 0.12)));
    });
    setFront(wrap(Math.round(motion.current.at)));
  }, [count, offset, wrap]);

  /** Glides towards the goal, and stops drawing once there. */
  const glide = useCallback(() => {
    const m = motion.current;
    if (m.frame) return;
    m.last = performance.now();
    const step = (now: number) => {
      const dt = clamp((now - m.last) / 1000, 0, 0.05);
      m.last = now;
      const ease = matchMedia(reducedQuery).matches ? 1 : 1 - Math.exp(-dt * 8);
      if (!m.hand?.dragging) m.at += (m.goal - m.at) * ease;
      m.spread += (m.opened - m.spread) * ease * 0.7;
      const done = Math.abs(m.goal - m.at) < 0.001 && Math.abs(m.opened - m.spread) < 0.002;
      if (done) {
        m.at = m.goal;
        m.spread = m.opened;
      }
      paint();
      m.frame = done ? 0 : requestAnimationFrame(step);
    };
    m.frame = requestAnimationFrame(step);
  }, [paint]);

  const turn = useCallback(
    (by: number) => {
      motion.current.goal = Math.round(motion.current.goal) + by;
      glide();
    },
    [glide],
  );

  useImperativeHandle(
    ref,
    () => ({
      jump(index: number) {
        const m = motion.current;
        m.at = m.goal = m.at + offset(index);
        paint();
      },
    }),
    [offset, paint],
  );

  useLayoutEffect(() => paint(), [paint]);

  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const m = motion.current;
    // The pictures fan out the first time they are seen.
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        m.opened = 1;
        glide();
      },
      { threshold: 0.35 },
    );
    seen.observe(node);

    // A sideways swipe on a trackpad turns the ring; up and down still scrolls the page.
    let rest = 0;
    function wheel(event: WheelEvent) {
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      m.at = m.goal = m.at + event.deltaX / 420;
      paint();
      window.clearTimeout(rest);
      rest = window.setTimeout(() => {
        m.goal = Math.round(m.at);
        glide();
      }, 140);
    }
    node.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("resize", paint);
    return () => {
      seen.disconnect();
      window.clearTimeout(rest);
      node.removeEventListener("wheel", wheel);
      window.removeEventListener("resize", paint);
      cancelAnimationFrame(m.frame);
      m.frame = 0;
    };
  }, [glide, paint]);

  function down(event: PointerEvent) {
    if (event.button) return;
    const m = motion.current;
    m.swallow = false;
    m.hand = { x: event.clientX, from: m.at, id: event.pointerId, dragging: false, speed: 0, time: event.timeStamp };
  }
  function move(event: PointerEvent) {
    const m = motion.current,
      hand = m.hand;
    if (!hand || hand.id !== event.pointerId) return;
    const dx = event.clientX - hand.x;
    if (!hand.dragging) {
      if (Math.abs(dx) < 7) return;
      hand.dragging = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    const width = stage.current!.querySelector("li")!.offsetWidth;
    const at = hand.from - dx / (width * 0.7);
    const dt = Math.max(event.timeStamp - hand.time, 8) / 1000;
    hand.speed = hand.speed * 0.4 + ((at - m.at) / dt) * 0.6;
    hand.time = event.timeStamp;
    m.at = m.goal = at;
    paint();
  }
  function up(event: PointerEvent) {
    const m = motion.current,
      hand = m.hand;
    if (!hand || hand.id !== event.pointerId) return;
    m.hand = null;
    if (!hand.dragging) return;
    // The click that follows a drag must not open a photograph.
    m.swallow = true;
    // A flick carries on for a few pictures; a finger held still does not.
    const fling = event.timeStamp - hand.time > 90 ? 0 : clamp(hand.speed * 0.2, -4, 4);
    m.goal = Math.round(m.at + fling);
    glide();
  }

  function press(index: number, from: HTMLElement) {
    if (motion.current.swallow) return void (motion.current.swallow = false);
    if (index === front) onOpen(index, from);
    else {
      motion.current.goal = Math.round(motion.current.at + offset(index));
      glide();
    }
  }

  function keys(event: KeyboardEvent) {
    const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    event.preventDefault();
    const next = wrap(Math.round(motion.current.goal) + by);
    turn(by);
    stage.current?.querySelectorAll("button")[next]?.focus({ preventScroll: true });
  }

  return (
    <div className="flow" role="group" aria-roledescription="karusel" aria-label="Fotografije radova">
      <div
        className="flow-stage"
        ref={stage}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={keys}
      >
        <ul>
          {list.map((work, i) => {
            const near = Math.min(wrap(i - front), wrap(front - i)) <= reach;
            return (
              <li key={work.id}>
                <button
                  type="button"
                  data-work={work.id}
                  tabIndex={i === front ? 0 : -1}
                  aria-label={i === front ? `Uvećajte: ${work.alt}` : work.alt}
                  onClick={(event) => press(i, event.currentTarget)}
                >
                  {near && (
                    <Image
                      src={workSrc(work.id)}
                      alt=""
                      fill
                      sizes="(max-width: 760px) 70vw, 440px"
                      draggable={false}
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="shell flow-bar">
        <button type="button" aria-label="Prethodna fotografija" onClick={() => turn(-1)}>
          ←
        </button>
        <div className="flow-caption" aria-live="polite">
          <small>
            {String(front + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </small>
          <p key={list[front].id}>{list[front].alt}</p>
        </div>
        <button type="button" aria-label="Sljedeća fotografija" onClick={() => turn(1)}>
          →
        </button>
        <span className="flow-progress" aria-hidden="true">
          <i style={{ transform: `scaleX(${(front + 1) / count})` }} />
        </span>
      </div>
      <p className="flow-hint" aria-hidden="true">
        Prevucite za sljedeću · dodirnite za uvećanje
      </p>
    </div>
  );
}
