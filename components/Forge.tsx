"use client";

import { useCallback, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { clink } from "../lib/forge/clink";
import type { ForgeScene } from "../lib/forge/scene";
import { useScene, type SceneFrame } from "../lib/use-scene";
import { Arrow } from "./Brand";

/** Which caption belongs to this much scrolling; -1 is the pause between two. */
function chapter(progress: number) {
  if (progress < 0.11) return 0;
  if (progress < 0.18) return -1;
  if (progress < 0.45) return 1;
  if (progress < 0.5) return -1;
  if (progress < 0.72) return 2;
  if (progress < 0.82) return -1;
  return 3;
}

/** Screen position of a pointer within an element, -1 → 1 with y upwards. */
const inside = (event: { clientX: number; clientY: number }, node: Element) => {
  const box = node.getBoundingClientRect();
  return [
    ((event.clientX - box.left) / box.width) * 2 - 1,
    1 - ((event.clientY - box.top) / box.height) * 2,
  ] as const;
};

export function Forge() {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<ForgeScene | null>(null);
  const sound = useRef(false);
  const bar = useRef<HTMLDivElement>(null);
  const [loud, setLoud] = useState(false);

  const create = useCallback(async () => {
    const { ForgeScene } = await import("../lib/forge/scene");
    return (scene.current = new ForgeScene());
  }, []);

  const onFrame = useCallback(({ progress }: SceneFrame) => {
    const node = section.current;
    if (!node) return;
    const stage = String(chapter(progress));
    if (node.dataset.stage !== stage) node.dataset.stage = stage;
    if (bar.current) bar.current.style.transform = `scaleX(${progress.toFixed(4)})`;
  }, []);

  useScene({ section, host, create, onFrame });

  function move(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse") scene.current?.point(...inside(event, event.currentTarget), true);
  }
  function leave() {
    scene.current?.point(0, 0, false);
  }
  // A click also follows a tap, but not a swipe that scrolls the page.
  function strike(event: MouseEvent<HTMLDivElement>) {
    scene.current?.strike(...inside(event, event.currentTarget));
    if (sound.current) clink();
  }

  return (
    <section ref={section} className="forge" data-theme="dark" data-stage="0" aria-labelledby="hero-title">
      <div className="forge-stage">
        <div
          className="forge-canvas"
          ref={host}
          onPointerMove={move}
          onPointerLeave={leave}
          onClick={strike}
          data-cursor="Udarite"
          aria-hidden="true"
        />

        <div className="forge-chapter forge-intro">
          <p className="eyebrow">Monte Kov · Danilovgrad</p>
          <h1 id="hero-title">
            <span>Iz vatre,</span> <em>po mjeri.</em>
          </h1>
          <p>Kapije, ograde, stepeništa i kovani namještaj.</p>
          <div className="forge-actions">
            <a className="button button-bronze" href="#radovi" data-magnetic>
              Pogledajte radove <Arrow />
            </a>
            <a className="button button-ghost" href="#kontakt">
              Zatražite ponudu
            </a>
          </div>
        </div>

        <div className="forge-chapter forge-middle">
          <h2>
            Voluta <em>po voluta.</em>
          </h2>
          <p>Linija se savija dok ne dobije oblik koji pristaje vašoj kući.</p>
        </div>
        <div className="forge-chapter forge-open">
          <h2>
            Otvorite <em>kapiju.</em>
          </h2>
          <p>Prvi utisak počinje ovdje.</p>
        </div>
        <div className="forge-chapter forge-arrive">
          <h2>
            Od vatre <em>do vašeg doma.</em>
          </h2>
          <p>Ovo je fotografija našeg rada. Ima ih još.</p>
          <a className="button button-bronze" href="#usluge">
            Prošetajte oko kuće <Arrow />
          </a>
        </div>

        <div className="forge-tools">
          <p className="forge-hint">
            <span className="for-mouse">Pređite mišem preko željeza · kliknite da udarite</span>
            <span className="for-touch">Dodirnite željezo</span>
          </p>
          <button
            type="button"
            aria-pressed={loud}
            onClick={() => {
              sound.current = !loud;
              setLoud(!loud);
              if (!loud) clink();
            }}
          >
            Zvuk {loud ? "uključen" : "isključen"}
          </button>
        </div>
        <p className="forge-note">3D ilustracija</p>
        <div className="forge-progress" ref={bar} aria-hidden="true" />
      </div>
    </section>
  );
}
