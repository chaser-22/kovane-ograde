"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { styles, type Finish, type GateStyle } from "../lib/catalog";
import { getLenis, scrollToSection } from "../lib/motion";
import { collectionIndex, collectionStops } from "../lib/showroom/timeline";
import { useScene, type SceneFrame } from "../lib/use-scene";
import { Arrow } from "./Brand";

// Matches the finish each concept wears in the 3D scene and in its still.
const finishes: Record<GateStyle, Finish> = { modern: "anthracite", classic: "black", privacy: "bronze" };

async function createCollection() {
  const { CollectionScene } = await import("../lib/showroom/collection");
  return new CollectionScene();
}

export function Collection() {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  useScene({
    section,
    host,
    create: createCollection,
    maxPixels: 2_800_000,
    onFrame: ({ progress }: SceneFrame) => {
      section.current!.style.setProperty("--p", progress.toFixed(4));
      setActive(Math.round(collectionIndex(progress)));
    },
  });

  function jump(index: number) {
    const node = section.current!;
    const top = node.getBoundingClientRect().top + window.scrollY;
    const y = top + (node.offsetHeight - window.innerHeight) * collectionStops[index];
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(y, { duration: 1.4 });
    else window.scrollTo(0, y);
  }

  function openInStudio(style: GateStyle) {
    window.dispatchEvent(new CustomEvent("studio:preset", { detail: { style, finish: finishes[style] } }));
    scrollToSection("studio");
  }

  return (
    <section id="radovi" className="collection" ref={section} data-theme="light" aria-labelledby="collection-title">
      <div className="collection-stage" data-active={styles[active].id}>
        <div className="collection-head">
          <p className="eyebrow">Kolekcija koncepata</p>
          <h2 id="collection-title">
            Tri karaktera. <em>Jedan prag.</em>
          </h2>
        </div>
        <div className="collection-words" aria-hidden="true">
          {styles.map((style, i) => (
            <span key={style.id} data-on={i === active} data-past={i < active}>
              {style.name}
            </span>
          ))}
        </div>
        <div
          className="collection-view"
          ref={host}
          role="img"
          aria-label={`Konceptualni 3D prikaz: ${styles[active].title}`}
        />
        <ol className="collection-list">
          {styles.map((style, i) => (
            <li key={style.id} data-on={i === active}>
              <div className="collection-still">
                <Image
                  src={`/showroom/concept-${style.id}.webp`}
                  alt={`Konceptualni prikaz: ${style.title}`}
                  fill
                  sizes="(max-width: 800px) 100vw, 33vw"
                />
              </div>
              <span className="collection-number">
                0{i + 1} / 0{styles.length} · {style.name}
              </span>
              <h3>{style.title}</h3>
              <p>{style.description}</p>
              <button type="button" className="text-link" onClick={() => openInStudio(style.id)}>
                Otvorite u studiju <Arrow />
              </button>
            </li>
          ))}
        </ol>
        <div className="collection-steps" role="group" aria-label="Izbor koncepta">
          {styles.map((style, i) => (
            <button key={style.id} type="button" aria-pressed={i === active} onClick={() => jump(i)}>
              {style.name}
            </button>
          ))}
        </div>
        <p className="concept-note">Konceptualni prikaz</p>
      </div>
    </section>
  );
}
