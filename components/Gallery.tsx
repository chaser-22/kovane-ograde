"use client";

import Image from "next/image";
import { useState, type PointerEvent } from "react";
import { company } from "../lib/company";
import { categories, works, workSrc, type Category, type Work } from "../lib/works";
import { Arrow } from "./Brand";
import { Rail } from "./Rail";
import { Viewer } from "./Viewer";

const firstShown = 12;
export type Filter = Category | "sve";

/** In the grid each photograph leans towards the mouse, with a glint where it rests. */
function lean(event: PointerEvent<HTMLButtonElement>) {
  if (event.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const node = event.currentTarget,
    box = node.getBoundingClientRect(),
    x = (event.clientX - box.left) / box.width,
    y = (event.clientY - box.top) / box.height;
  node.style.setProperty("--rx", `${(0.5 - y) * 9}deg`);
  node.style.setProperty("--ry", `${(x - 0.5) * 11}deg`);
  node.style.setProperty("--x", `${x * 100}%`);
  node.style.setProperty("--y", `${y * 100}%`);
}
function settle(event: PointerEvent<HTMLButtonElement>) {
  for (const name of ["--rx", "--ry"]) event.currentTarget.style.removeProperty(name);
}

export function Gallery({
  filter,
  onFilter,
  onQuote,
}: {
  filter: Filter;
  onFilter: (filter: Filter) => void;
  onQuote: (work: Work) => void;
}) {
  // Which filter has been unfolded; choosing another folds the wall again.
  const [unfolded, setUnfolded] = useState<Filter | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [grid, setGrid] = useState(false);
  const matching = filter === "sve" ? works : works.filter((work) => work.category === filter);
  const shown = unfolded === filter ? matching : matching.slice(0, firstShown);

  return (
    <section id="radovi" className="gallery" data-theme="dark" aria-labelledby="gallery-title">
      <div className="shell">
        <div className="gallery-head">
          <p className="eyebrow">Svi radovi</p>
          <h2 id="gallery-title" data-split>
            Izrađeno <em>i postavljeno.</em>
          </h2>
        </div>

        <div className="filters" role="group" aria-label="Vrsta radova">
          {[{ id: "sve" as const, name: "Sve" }, ...categories].map((item) => (
            <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => onFilter(item.id)}>
              {item.name}
              <small>{item.id === "sve" ? works.length : works.filter((work) => work.category === item.id).length}</small>
            </button>
          ))}
        </div>

      </div>

      {grid ? (
        <div className="shell">
          <ul className="wall">
            {shown.map((work, i) => (
              <li key={work.id}>
                <button
                  type="button"
                  onClick={() => setOpen(i)}
                  onPointerMove={lean}
                  onPointerLeave={settle}
                  data-cursor="Otvori"
                >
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
        </div>
      ) : (
        <Rail key={filter} list={matching} onOpen={setOpen} />
      )}

      <div className="shell gallery-more">
        {grid && unfolded !== filter && matching.length > firstShown && (
          <button type="button" className="button button-bronze" onClick={() => setUnfolded(filter)}>
            Prikažite još ({matching.length - firstShown})
          </button>
        )}
        <button type="button" className="text-link" onClick={() => setGrid(!grid)}>
          {grid ? "Okačite ih nazad na šinu" : "Pogledajte sve odjednom, u mreži"}
        </button>
        <a className="text-link" href={company.instagram} target="_blank" rel="noreferrer">
          Više na Instagramu {company.instagramHandle} <Arrow />
        </a>
      </div>

      <Viewer list={matching} at={open} onStep={setOpen} onClose={() => setOpen(null)} onQuote={onQuote} />
    </section>
  );
}
