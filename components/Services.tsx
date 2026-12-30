"use client";

import Image from "next/image";
import { useRef, type PointerEvent } from "react";
import { categories, workSrc, type Category } from "../lib/works";
import { Arrow } from "./Brand";

const text: Record<Category, string> = {
  kapije: "Ulaz koji se prvi vidi: krilne, klizne i pješačke, izrađene po mjeri.",
  ograde: "Ritam profila koji uokviruje dvorište, terasu i balkon.",
  stepenista: "Gelenderi i stepeništa koja se vide iz svakog ugla kuće.",
  namjestaj: "Kovane linije i izvan ulaza: namještaj i detalji prema vašoj zamisli.",
};

/** The four kinds of work as large rows; a photograph follows the mouse over them. */
export function Services({ onPick }: { onPick: (category: Category) => void }) {
  const list = useRef<HTMLUListElement>(null);

  function follow(event: PointerEvent) {
    const node = list.current;
    if (!node || event.pointerType !== "mouse") return;
    const box = node.getBoundingClientRect();
    node.style.setProperty("--x", `${event.clientX - box.left}px`);
    node.style.setProperty("--y", `${event.clientY - box.top}px`);
  }

  return (
    <section id="usluge" className="services" data-theme="dark" aria-labelledby="services-title">
      <div className="shell">
        <p className="eyebrow">Šta radimo</p>
        <h2 id="services-title" data-split>
          Više od ograde. <em>Potpis vašeg doma.</em>
        </h2>
        <ul className="rows" ref={list} onPointerMove={follow}>
          {categories.map((category, i) => (
            <li key={category.id} data-rise>
              <button type="button" onClick={() => onPick(category.id)} data-cursor="Pogledaj">
                <small>0{i + 1}</small>
                <strong>{category.name}</strong>
                <span>{text[category.id]}</span>
                <Arrow />
              </button>
              <div className="row-photo" aria-hidden="true">
                <Image src={workSrc(category.cover)} alt="" fill sizes="(max-width: 900px) 30vw, 320px" />
              </div>
            </li>
          ))}
        </ul>
        <ul className="services-promises">
          <li data-rise>Izrada po mjeri</li>
          <li data-rise>Stručan dizajn</li>
          <li data-rise>Dugogodišnje iskustvo</li>
        </ul>
      </div>
    </section>
  );
}
