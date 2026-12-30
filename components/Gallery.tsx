"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { company } from "../lib/company";
import { getLenis } from "../lib/motion";
import { categories, works, workSrc, type Category, type Work } from "../lib/works";
import { Arrow } from "./Brand";

const firstShown = 12;
type Filter = Category | "sve";

export function Gallery({ onQuote }: { onQuote: (work: Work) => void }) {
  const [filter, setFilter] = useState<Filter>("sve");
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const swipe = useRef<number | null>(null);

  const matching = filter === "sve" ? works : works.filter((work) => work.category === filter);
  const shown = all ? matching : matching.slice(0, firstShown);
  const current = open === null ? null : matching[open];

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (open !== null && !node.open) {
      node.showModal();
      getLenis()?.stop();
    }
  }, [open]);

  function choose(next: Filter) {
    setFilter(next);
    setAll(false);
  }
  function close() {
    dialog.current?.close();
    getLenis()?.start();
    setOpen(null);
  }
  const step = (by: number) => setOpen((at) => (at === null ? at : (at + by + matching.length) % matching.length));

  function release(event: PointerEvent) {
    const from = swipe.current;
    swipe.current = null;
    if (from !== null && Math.abs(event.clientX - from) > 50) step(event.clientX < from ? 1 : -1);
  }

  return (
    <section id="radovi" className="gallery" data-theme="light" aria-labelledby="gallery-title">
      <div className="shell">
        <div className="gallery-head">
          <p className="eyebrow">Naši radovi</p>
          <h2 id="gallery-title" data-split>
            Izrađeno <em>i postavljeno.</em>
          </h2>
          <p data-rise>Fotografije naših radova. Izaberite vrstu ili otvorite sliku za veći prikaz.</p>
        </div>

        <ul className="covers">
          {categories.map((category) => (
            <li key={category.id} data-rise>
              <button type="button" aria-pressed={filter === category.id} onClick={() => choose(category.id)}>
                <Image src={workSrc(category.cover)} alt="" fill sizes="(max-width: 760px) 50vw, 25vw" />
                <span>
                  {category.name}
                  <small>{works.filter((work) => work.category === category.id).length} fotografija</small>
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className="filters" role="group" aria-label="Vrsta radova">
          {[{ id: "sve" as const, name: "Sve" }, ...categories].map((item) => (
            <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => choose(item.id)}>
              {item.name}
            </button>
          ))}
        </div>

        <ul className="wall">
          {shown.map((work, i) => (
            <li key={work.id}>
              <button type="button" onClick={() => setOpen(i)} data-cursor="Otvori">
                <Image
                  src={workSrc(work.id)}
                  alt={work.alt}
                  width={work.width}
                  height={work.height}
                  sizes="(max-width: 600px) 50vw, (max-width: 1100px) 33vw, 25vw"
                />
              </button>
            </li>
          ))}
        </ul>

        <div className="gallery-more">
          {!all && matching.length > firstShown && (
            <button type="button" className="button button-iron" onClick={() => setAll(true)}>
              Prikažite još ({matching.length - firstShown})
            </button>
          )}
          <a className="text-link" href={company.instagram} target="_blank" rel="noreferrer">
            Više na Instagramu {company.instagramHandle} <Arrow />
          </a>
        </div>
      </div>

      <dialog
        ref={dialog}
        className="viewer"
        aria-label="Prikaz fotografije"
        onClose={() => {
          getLenis()?.start();
          setOpen(null);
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
                {open! + 1} / {matching.length}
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
    </section>
  );
}
