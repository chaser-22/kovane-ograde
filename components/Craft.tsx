"use client";

import Image from "next/image";
import { useCallback, useRef, useState } from "react";
import { craftStage } from "../lib/showroom/timeline";
import type { CraftLabel, CraftScene } from "../lib/showroom/craft";
import { useScene, type SceneFrame } from "../lib/use-scene";
import { Arrow } from "./Brand";

const steps = [
  {
    title: "Mjera i skica",
    text: "Proporcije kapije polaze od širine prilaza, visine zida i načina otvaranja.",
  },
  {
    title: "Oblikovanje čelika",
    text: "Profili i ornamenti formiraju se, povezuju i obrađuju kako bi spojevi pratili ritam crteža.",
  },
  {
    title: "Završna obrada",
    text: "Površina i ton određuju kako metal izgleda uz kamen, drvo i fasadu.",
  },
];

function pin(element: HTMLElement | null, label: CraftLabel) {
  if (!element) return;
  element.style.left = `${label.x * 100}%`;
  element.style.top = `${label.y * 100}%`;
  element.style.opacity = String(label.opacity);
}

export function Craft() {
  const section = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<CraftScene | null>(null);
  const widthLabel = useRef<HTMLSpanElement>(null);
  const heightLabel = useRef<HTMLSpanElement>(null);
  const [stage, setStage] = useState(0);

  const create = useCallback(async () => {
    const { CraftScene } = await import("../lib/showroom/craft");
    scene.current = new CraftScene();
    return scene.current;
  }, []);

  useScene({
    section,
    host,
    create,
    maxPixels: 2_800_000,
    onFrame: ({ progress }: SceneFrame) => {
      section.current!.style.setProperty("--p", progress.toFixed(4));
      setStage(craftStage(progress));
      if (scene.current) {
        pin(widthLabel.current, scene.current.labels.width);
        pin(heightLabel.current, scene.current.labels.height);
      }
    },
  });

  return (
    <>
      <section id="izrada" className="craft" ref={section} data-theme="dark" aria-labelledby="craft-title">
        <div className="craft-stage">
          <div
            className="craft-view"
            ref={host}
            role="img"
            aria-label="3D prikaz kapije od linijskog crteža, preko čelika, do završne obrade"
          />
          <span className="craft-label" ref={widthLabel} aria-hidden="true">
            340 cm
          </span>
          <span className="craft-label" ref={heightLabel} aria-hidden="true">
            185 cm
          </span>
          <div className="craft-copy">
            <p className="eyebrow">Radionica</p>
            <h2 id="craft-title">
              Od skice <em>do čelika.</em>
            </h2>
            <ol>
              {steps.map((step, i) => (
                <li key={step.title} data-on={i === stage}>
                  <span>0{i + 1}</span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <a className="text-link" href="#studio">
              Isprobajte studio <Arrow />
            </a>
          </div>
          <div className="craft-progress" aria-hidden="true">
            <i />
          </div>
          <p className="concept-note">Konceptualni prikaz</p>
        </div>
      </section>
      <figure className="workshop" data-theme="dark">
        <Image
          src="/concepts/workshop.webp"
          alt="Varnice pri obradi čeličnog ornamenta na radnom stolu"
          fill
          sizes="100vw"
          data-parallax="9"
        />
        <figcaption>Ilustracija obrade čelika</figcaption>
      </figure>
    </>
  );
}
