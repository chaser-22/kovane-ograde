"use client";

import Image from "next/image";
import { useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { company } from "../lib/company";
import { morphMarked } from "../lib/motion";
import { categories, works, workSrc, type Category, type Work } from "../lib/works";
import { Arrow } from "./Brand";
import { Flow, type FlowHandle } from "./Flow";
import { useViewer, Viewer } from "./Viewer";

const firstShown = 12;
export type Filter = Category | "sve";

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
  const viewer = useViewer();
  const flow = useRef<FlowHandle>(null);
  // The ring in depth, or every photograph laid out at once.
  const [grid, setGrid] = useState(false);
  const matching = filter === "sve" ? works : works.filter((work) => work.category === filter);
  const shown = unfolded === filter ? matching : matching.slice(0, firstShown);

  /** In the grid, photographs that stay slide to their new places; the rest fade. */
  function rearrange(change: () => void) {
    if (grid) void morphMarked("wall", () => flushSync(change));
    else change();
  }

  return (
    <section id="radovi" className="gallery" aria-labelledby="gallery-title">
      <div className="shell">
        <div className="gallery-head">
          <div>
            <p className="eyebrow">Svi radovi</p>
            <h2 id="gallery-title" data-split>
              Izrađeno <em>i postavljeno.</em>
            </h2>
          </div>
          <div className="filters" role="group" aria-label="Vrsta radova">
            {[{ id: "sve" as const, name: "Sve" }, ...categories].map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={filter === item.id}
                onClick={() => rearrange(() => onFilter(item.id))}
              >
                {item.name}
                <sup>{item.id === "sve" ? works.length : works.filter((work) => work.category === item.id).length}</sup>
              </button>
            ))}
          </div>
        </div>

        <button type="button" className="gallery-mode" onClick={() => setGrid(!grid)}>
          {grid ? "Nazad na 3D prikaz" : "Sve fotografije odjednom"}
        </button>
      </div>

      {grid ? (
        <div className="shell">
            <ul className="wall">
              {shown.map((work, i) => (
                <li key={work.id} style={{ "--name": `work-${work.id}` } as CSSProperties}>
                  <button type="button" data-work={work.id} onClick={(event) => viewer.show(i, event.currentTarget)}>
                    <span className="wall-photo">
                      <Image
                        src={workSrc(work.id)}
                        alt={work.alt}
                        fill
                        sizes="(max-width: 760px) 50vw, (max-width: 1100px) 33vw, 25vw"
                      />
                    </span>
                    <span className="wall-caption" aria-hidden="true">
                      <small>{String(i + 1).padStart(2, "0")}</small>
                      <span>{work.alt}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
        </div>
      ) : (
        // A different kind of work is a new ring, which fans out from the front.
        <Flow key={filter} ref={flow} list={matching} onOpen={viewer.show} />
      )}

      <div className="shell">
        <div className="gallery-more">
          {grid && unfolded !== filter && matching.length > firstShown && (
            <button type="button" className="button button-line" onClick={() => rearrange(() => setUnfolded(filter))}>
              Prikažite još ({matching.length - firstShown})
            </button>
          )}
          <a className="text-link" href={company.instagram} target="_blank" rel="noreferrer">
            Više na Instagramu {company.instagramHandle} <Arrow />
          </a>
        </div>
      </div>

      <Viewer
        list={matching}
        at={viewer.at}
        within="#radovi"
        onStep={(next) => {
          viewer.setAt(next);
          // Closing returns to the picture last looked at.
          flow.current?.jump(next);
        }}
        onClose={() => viewer.setAt(null)}
        onQuote={onQuote}
      />
    </section>
  );
}
