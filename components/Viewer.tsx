"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { flushSync } from "react-dom";
import { decoded, getLenis, morph } from "../lib/motion";
import { workSrc, type Work } from "../lib/works";
import { Arrow } from "./Brand";

/**
 * Which photograph is open, and the opening of it: the small picture that was
 * chosen grows into the large one.
 */
export function useViewer() {
  const [at, setAt] = useState<number | null>(null);
  const show = useCallback((index: number, from: HTMLElement) => {
    const small = from.querySelector("img");
    if (small) small.style.viewTransitionName = "photo";
    void morph(async () => {
      if (small) small.style.viewTransitionName = "";
      flushSync(() => setAt(index));
      await decoded(document.querySelector(".viewer[open] .viewer-photo img"));
    });
  }, []);
  return { at, setAt, show };
}

/** One photograph on the whole screen, with arrows, swiping and a way to ask for the like. */
export function Viewer({
  list,
  at,
  within,
  onStep,
  onClose,
  onQuote,
}: {
  list: readonly Work[];
  at: number | null;
  /** The section holding the small pictures, so that closing can return to one. */
  within: string;
  onStep: (at: number) => void;
  onClose: () => void;
  onQuote: (work: Work) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const swipe = useRef<number | null>(null);
  const [stepped, setStepped] = useState(false);
  const current = at === null ? null : list[at];

  useEffect(() => {
    const node = dialog.current;
    if (!node || at === null || node.open) return;
    node.showModal();
    getLenis()?.stop();
  }, [at]);

  function shut() {
    dialog.current?.close();
    // Restart now: the dialog's close event arrives later and would cancel a scroll started next.
    getLenis()?.start();
    setStepped(false);
    onClose();
  }
  function close() {
    const small = current && document.querySelector<HTMLElement>(`${within} [data-work="${current.id}"] img`);
    const box = small?.getBoundingClientRect();
    const inView = !!box && box.bottom > 0 && box.top < window.innerHeight;
    void morph(() => {
      flushSync(shut);
      if (small && inView) small.style.viewTransitionName = "photo";
    }).finally(() => {
      if (small) small.style.viewTransitionName = "";
    });
  }
  const step = (by: number) => {
    if (at === null) return;
    setStepped(true);
    onStep((at + by + list.length) % list.length);
  };
  function release(event: PointerEvent) {
    const from = swipe.current;
    swipe.current = null;
    if (from !== null && Math.abs(event.clientX - from) > 50) step(event.clientX < from ? 1 : -1);
  }

  return (
    <dialog
      ref={dialog}
      className="viewer"
      aria-label="Prikaz fotografije"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClose={() => getLenis()?.start()}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight") step(1);
        if (event.key === "ArrowLeft") step(-1);
      }}
      data-lenis-prevent
    >
      {current && (
        <>
          <div className="viewer-top">
            <span aria-live="polite">
              {at! + 1} / {list.length}
            </span>
            <button type="button" onClick={close} autoFocus>
              Zatvori
            </button>
          </div>
          <div
            className="viewer-photo"
            data-stepped={stepped || undefined}
            onPointerDown={(event) => (swipe.current = event.clientX)}
            onPointerUp={release}
            onPointerCancel={() => (swipe.current = null)}
          >
            <Image
              key={current.id}
              src={workSrc(current.id)}
              alt={current.alt}
              width={current.width}
              height={current.height}
              sizes="100vw"
              loading="eager"
              draggable={false}
            />
          </div>
          <div className="viewer-bottom">
            <button type="button" className="viewer-step" aria-label="Prethodna fotografija" onClick={() => step(-1)}>
              ←
            </button>
            <div>
              <p>{current.alt}</p>
              <button
                type="button"
                className="button button-solid"
                onClick={() => {
                  shut();
                  onQuote(current);
                }}
              >
                Želim nešto ovakvo <Arrow />
              </button>
            </div>
            <button type="button" className="viewer-step" aria-label="Sljedeća fotografija" onClick={() => step(1)}>
              →
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
