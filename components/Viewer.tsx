"use client";

import Image from "next/image";
import { useEffect, useRef, type PointerEvent } from "react";
import { getLenis } from "../lib/motion";
import { workSrc, type Work } from "../lib/works";
import { Arrow } from "./Brand";

/** One photograph on the whole screen, with arrows, swiping and a way to ask for the like. */
export function Viewer({
  list,
  at,
  onStep,
  onClose,
  onQuote,
}: {
  list: readonly Work[];
  at: number | null;
  onStep: (at: number) => void;
  onClose: () => void;
  onQuote: (work: Work) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const swipe = useRef<number | null>(null);
  const current = at === null ? null : list[at];

  useEffect(() => {
    const node = dialog.current;
    if (!node || at === null || node.open) return;
    node.showModal();
    getLenis()?.stop();
  }, [at]);

  function close() {
    dialog.current?.close();
    // Restart now: the dialog's close event arrives later and would cancel a scroll started next.
    getLenis()?.start();
    onClose();
  }
  const step = (by: number) => {
    if (at !== null) onStep((at + by + list.length) % list.length);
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
      onClose={() => {
        getLenis()?.start();
        onClose();
      }}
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
            onPointerDown={(event) => (swipe.current = event.clientX)}
            onPointerUp={release}
            onPointerCancel={() => (swipe.current = null)}
          >
            <Image key={current.id} src={workSrc(current.id)} alt={current.alt} fill sizes="100vw" draggable={false} />
          </div>
          <div className="viewer-bottom">
            <button type="button" className="viewer-step" aria-label="Prethodna fotografija" onClick={() => step(-1)}>
              ←
            </button>
            <div>
              <p>{current.alt}</p>
              <button
                type="button"
                className="button button-bronze"
                onClick={() => {
                  close();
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
