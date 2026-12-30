"use client";

import Image from "next/image";
import { useState } from "react";
import { categories, works, workSrc, type Category, type Work } from "../lib/works";
import { Arrow } from "./Brand";
import { useViewer, Viewer } from "./Viewer";

/** The four kinds of work, each shown large, with two more pictures beside the words. */
export function Services({ onPick, onQuote }: { onPick: (category: Category) => void; onQuote: (work: Work) => void }) {
  // Which kind the open viewer is leafing through.
  const [kind, setKind] = useState<Category>("kapije");
  const viewer = useViewer();
  const listOf = (category: Category) => works.filter((work) => work.category === category);

  return (
    <section id="usluge" className="services" aria-labelledby="services-title">
      <div className="shell">
        <div className="services-head">
          <p className="eyebrow">Šta radimo</p>
          <h2 id="services-title" data-split>
            Od ulaza <em>do namještaja.</em>
          </h2>
        </div>

        {categories.map((category, i) => {
          const list = listOf(category.id);
          const cover = list.findIndex((work) => work.id === category.cover);
          const others = list.filter((work) => work.id !== category.cover).slice(0, 2);
          const open = (index: number, from: HTMLElement) => {
            setKind(category.id);
            viewer.show(index, from);
          };
          const picture = (work: Work, index: number, sizes: string) => (
            <button type="button" data-work={work.id} onClick={(event) => open(index, event.currentTarget)}>
              <Image src={workSrc(work.id)} alt={work.alt} fill sizes={sizes} />
            </button>
          );
          const tall = list[cover].height > list[cover].width;

          return (
            <article className="service" key={category.id} data-tall={tall || undefined}>
              <figure className="service-cover" data-rise>
                {picture(list[cover], cover, "(max-width: 900px) 92vw, 55vw")}
              </figure>
              <div className="service-words" data-rise>
                <small aria-hidden="true">0{i + 1}</small>
                <h3>{category.name}</h3>
                <p>{category.text}</p>
                <ul>
                  {others.map((work) => (
                    <li key={work.id}>{picture(work, list.indexOf(work), "(max-width: 900px) 46vw, 18vw")}</li>
                  ))}
                </ul>
                <button type="button" className="text-link" onClick={() => onPick(category.id)}>
                  Svi radovi ove vrste ({list.length}) <Arrow />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <Viewer
        list={listOf(kind)}
        at={viewer.at}
        within="#usluge"
        onStep={viewer.setAt}
        onClose={() => viewer.setAt(null)}
        onQuote={onQuote}
      />
    </section>
  );
}
