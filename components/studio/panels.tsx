"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import {
  applyLook,
  applyStyle,
  counts,
  densities,
  directions,
  fills,
  finishes,
  gaps,
  layouts,
  limits,
  looks,
  mounts,
  openings,
  ornaments,
  postCaps,
  products,
  profiles,
  rules,
  sides,
  sizeOf,
  styles,
  surprise,
  tips,
  tops,
  weights,
  type Design,
  type GateBuild,
} from "../../lib/catalog";
import { defaultPlacement, loadPropertyPhoto, type Placement, type PropertyPhoto } from "../../lib/property-photo";
import { Choice, Dimension, Stepper, Toggle } from "./controls";
import { Icon, Tool, type Drawing } from "./icons";

export type Edit = (change: Partial<Design> | ((design: Design) => Design), group?: string) => void;

const options = <T extends string>(record: Record<T, string>, art: Record<T, Drawing>, only?: readonly T[]) =>
  (only ?? (Object.keys(record) as T[])).map((id) => ({ id, label: record[id], art: <Icon name={art[id]} /> }));

const art = {
  openings: { swing: "swing", slide: "slide" },
  sides: { left: "left", right: "right" },
  slideTo: { left: "slideLeft", right: "slide" },
  mounts: { ground: "ground", wall: "wall" },
  tops: { arch: "arch", flat: "flat", dip: "dip" },
  tips: { spear: "spear", ball: "ball", none: "plain" },
  ornaments: { scroll: "scroll", ring: "ring", diamond: "diamond", none: "empty" },
  layouts: { all: "all", middle: "middle", alternate: "alternate" },
  profiles: { standard: "standard", square: "square", round: "round", hex: "hex", flat: "band" },
  weights: { slim: "slim", medium: "medium", heavy: "heavy" },
  densities: { open: "open", standard: "regular", dense: "dense" },
  directions: { vertical: "vertical", horizontal: "horizontal" },
  gaps: { none: "closed", small: "narrow", wide: "wide" },
  fills: { open: "see", base: "solid" },
  caps: { flat: "capFlat", pyramid: "capPoint", sphere: "capBall" },
} as const;

/** What it is, how it opens and how big it is. */
export function Basics({ design, edit, onSizing }: { design: Design; edit: Edit; onSizing: () => void }) {
  const allowed = rules(design),
    size = sizeOf(design),
    range = limits(design);
  const fence = design.product === "fence",
    set = design.product === "set";
  const resize = (key: "width" | "height", value: number) => {
    onSizing();
    edit(
      (current) => ({
        ...current,
        size: { ...current.size, [current.product]: { ...sizeOf(current), [key]: value } },
      }),
      `size-${key}`,
    );
  };
  return (
    <>
      <Choice
        legend="Šta dizajniramo?"
        variant="cards"
        columns={2}
        value={design.product}
        onChange={(product) => edit({ product, members: {} })}
        options={products.map((item) => ({
          id: item.id,
          label: item.name,
          hint: item.hint,
          art: <Icon name={item.id} />,
        }))}
      />
      {allowed.opening && (
        <Choice
          legend={set ? "Otvaranje kolske kapije" : "Otvaranje"}
          value={design.opening}
          onChange={(opening) => edit({ opening })}
          options={options(openings, art.openings)}
        />
      )}
      {allowed.slide && (
        <Choice
          legend="Klizi na stranu"
          value={design.slideTo}
          onChange={(slideTo) => edit({ slideTo })}
          options={options(sides, art.slideTo)}
        />
      )}
      {allowed.hinge && (
        <Choice
          legend="Šarke"
          value={design.hinge}
          onChange={(hinge) => edit({ hinge })}
          options={options(sides, art.sides)}
        />
      )}
      {set && (
        <>
          <Choice
            legend="Pješačka kapija stoji"
            value={design.walkSide}
            onChange={(walkSide) => edit({ walkSide, members: {} })}
            options={options(sides, art.sides)}
          />
          <Stepper
            label="Polja ograde sa svake strane"
            value={design.wings}
            {...counts.wings}
            onChange={(wings) => edit({ wings, members: {} })}
          />
        </>
      )}
      {fence && <Stepper label="Broj polja" value={design.bays} {...counts.bays} onChange={(bays) => edit({ bays })} />}
      {allowed.mount && (
        <Choice
          legend="Ograda stoji"
          value={design.mount}
          onChange={(mount) => edit({ mount })}
          options={options(mounts, art.mounts)}
        />
      )}
      <fieldset className="measures">
        <legend>Mjere</legend>
        <Dimension
          label={fence ? "Širina jednog polja" : set ? "Širina kolske kapije" : "Širina"}
          value={size.width}
          {...range.width}
          onChange={(value) => resize("width", value)}
        />
        <Dimension label="Visina" value={size.height} {...range.height} onChange={(value) => resize("height", value)} />
        <p className="note">Mjere služe samo za prikaz. Tačne mjere uzimaju se na licu mjesta.</p>
      </fieldset>
    </>
  );
}

/** Ready-made looks, then style, colour and silhouette. */
export function Look({ design, build, edit }: { design: Design; build: GateBuild; edit: Edit }) {
  const allowed = rules(design);
  const same = JSON.stringify(design);
  return (
    <>
      <fieldset className="looks">
        <legend>Gotovi izgledi</legend>
        <div>
          {looks.map((look) => {
            const finish = finishes.find((item) => item.id === look.swatch)!;
            return (
              <button
                key={look.name}
                type="button"
                aria-pressed={JSON.stringify(applyLook(design, look)) === same}
                onClick={() => edit((current) => applyLook(current, look))}
              >
                <i style={{ background: finish.color }} />
                {look.name}
              </button>
            );
          })}
          <button type="button" className="surprise" onClick={() => edit((current) => surprise(current))}>
            <Tool name="dice" />
            Iznenadite me
          </button>
        </div>
      </fieldset>
      <Choice
        legend="Stil"
        variant="cards"
        value={design.style}
        onChange={(style) => edit((current) => applyStyle(current, style))}
        options={styles.map((style) => ({
          id: style.id,
          label: style.name,
          art: (
            <Image
              src={`/showroom/concept-${style.id}.webp`}
              alt=""
              width={144}
              height={96}
              sizes="(max-width: 960px) 33vw, 140px"
            />
          ),
        }))}
      />
      <Choice
        legend="Boja"
        variant="swatches"
        value={design.finish}
        onChange={(finish) => edit({ finish })}
        options={finishes.map((finish) => ({
          id: finish.id,
          label: finish.name,
          art: (
            <i
              style={{ background: `radial-gradient(circle at 32% 28%, ${finish.shine}, ${finish.color} 56%, #0d0e0b 130%)` }}
            />
          ),
        }))}
      />
      {allowed.tops.length > 1 ? (
        <Choice
          legend={design.product === "fence" ? "Gornja linija" : "Oblik vrha"}
          columns={3}
          value={build.top}
          onChange={(top) => edit({ top })}
          options={options(tops, art.tops, allowed.tops)}
        />
      ) : (
        <p className="note">
          {design.style === "privacy" ? "Pune lamele imaju ravan vrh." : "Vodoravne šipke imaju ravan vrh."}
        </p>
      )}
    </>
  );
}

/** Only the parts that can really go on this product in this style. */
export function Details({
  design,
  build,
  edit,
  onPickBar,
}: {
  design: Design;
  build: GateBuild;
  edit: Edit;
  onPickBar: () => void;
}) {
  const allowed = rules(design),
    fence = design.product === "fence";
  return (
    <>
      {allowed.direction && (
        <Choice
          legend="Smjer šipki"
          value={design.direction}
          onChange={(direction) => edit({ direction })}
          options={options(directions, art.directions)}
        />
      )}
      {allowed.gap && (
        <Choice
          legend="Razmak lamela"
          value={build.gap}
          onChange={(gap) => edit({ gap })}
          options={options(gaps, art.gaps)}
        />
      )}
      {allowed.tips.length > 0 && (
        <Choice
          legend="Vrhovi šipki"
          value={build.tip}
          onChange={(tip) => edit({ tip })}
          options={options(tips, art.tips, allowed.tips)}
        />
      )}
      {allowed.ornaments.length > 0 && (
        <Choice
          legend="Ukras"
          value={build.ornament}
          onChange={(ornament) => edit({ ornament })}
          options={options(ornaments, art.ornaments, allowed.ornaments)}
        />
      )}
      {build.ornament !== "none" && (
        <Choice
          legend="Raspored ukrasa"
          value={design.layout}
          onChange={(layout) => edit({ layout })}
          options={options(layouts, art.layouts)}
        />
      )}
      {(allowed.rings || allowed.crest) && (
        <div className="toggles">
          {allowed.rings && (
            <Toggle label="Bronzani prstenovi na šipkama" checked={build.rings} onChange={(rings) => edit({ rings })} />
          )}
          {allowed.crest && (
            <Toggle label="Ukras na vrhu kapije" checked={build.crest} onChange={(crest) => edit({ crest })} />
          )}
        </div>
      )}
      {allowed.spacing && (
        <>
          <Choice
            legend="Debljina šipki"
            value={design.weight}
            onChange={(weight) => edit({ weight })}
            options={options(weights, art.weights)}
          />
          <Choice
            legend="Gustina šipki"
            value={design.density}
            onChange={(density) => edit({ density, members: {} })}
            options={options(densities, art.densities)}
          />
        </>
      )}
      {allowed.upright && (
        <Choice
          legend="Profil šipki"
          columns={5}
          value={build.profile}
          onChange={(profile) => edit({ profile })}
          options={options(profiles, art.profiles)}
        />
      )}
      {allowed.fill && (
        <Choice
          legend="Donji dio"
          value={design.fill}
          onChange={(fill) => edit({ fill })}
          options={options(fills, art.fills)}
        />
      )}
      <Choice
        legend="Kape stubova"
        value={design.cap}
        onChange={(cap) => edit({ cap })}
        options={options(postCaps, art.caps)}
      />
      {allowed.upright && (
        <div className="single-bar">
          <p>
            <b>Jedna šipka drugačija?</b> Dodirnite je na modelu.
          </p>
          <button type="button" className="plain-button" onClick={onPickBar}>
            Izaberite šipku
          </button>
        </div>
      )}
      {design.style === "privacy" && (
        <p className="note">Kod punih lamela nema vrhova, ukrasa ni pojedinačnih šipki.</p>
      )}
      {fence && design.style === "classic" && (
        <p className="note">Ukras na vrhu, šarke i ručka postoje samo na kapiji.</p>
      )}
    </>
  );
}

/** The design placed on the visitor's own photograph, entirely in the browser. */
export function House({
  photo,
  onPhoto,
  placement,
  changePlacement,
}: {
  photo: PropertyPhoto | null;
  onPhoto: (photo: PropertyPhoto | null) => void;
  placement: Placement;
  changePlacement: (value: Placement) => void;
}) {
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef(0);

  async function choose(file?: File) {
    const id = ++request.current;
    if (file && (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024)) {
      setLoading(false);
      setStatus("Odaberite JPG, PNG ili WebP fotografiju do 15 MB.");
      return;
    }
    const source = file ? URL.createObjectURL(file) : "/concepts/adriatic-villa-small.webp";
    setStatus("");
    setLoading(true);
    try {
      const loaded = await loadPropertyPhoto(source);
      if (id === request.current) onPhoto(loaded);
    } catch {
      if (id === request.current) setStatus("Fotografija se ne može otvoriti. Pokušajte sa drugom datotekom.");
    } finally {
      if (file) URL.revokeObjectURL(source);
      if (id === request.current) setLoading(false);
    }
  }

  return (
    <div className="house">
      <h3>Pogledajte ga pred svojom kućom</h3>
      <p className="note">Dodajte fotografiju prilaza. Ona ostaje u vašem pregledaču i nikuda se ne šalje.</p>
      <div className="house-actions" aria-busy={loading}>
        <label className="photo-upload button button-iron">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) void choose(file);
            }}
          />
          {photo ? "Zamijenite fotografiju" : "Dodajte fotografiju"}
        </label>
        <button type="button" className="plain-button" onClick={() => void choose()}>
          Koristite primjer
        </button>
        {photo && (
          <button
            type="button"
            className="plain-button"
            onClick={() => {
              request.current += 1;
              setLoading(false);
              onPhoto(null);
              setStatus("Fotografija je uklonjena.");
            }}
          >
            Uklonite
          </button>
        )}
      </div>
      <p className="photo-status" role="status">
        {loading ? "Pripremamo fotografiju…" : status}
      </p>
      {photo && (
        <>
          <ol className="house-steps">
            <li>Povucite model na prilaz.</li>
            <li>Veličinu mijenjajte sa dva prsta ili klizačem.</li>
            <li>Ostale izbore i dalje mijenjate dok gledate fotografiju.</li>
          </ol>
          {(
            [
              { key: "size", name: "Veličina", min: 10, max: 150 },
              { key: "tilt", name: "Nagib", min: -25, max: 25 },
            ] as const
          ).map(({ key, name, min, max }) => (
            <label key={key} className="slider">
              <span>{name}</span>
              <input
                type="range"
                min={min}
                max={max}
                value={placement[key]}
                onChange={(event) => changePlacement({ ...placement, [key]: event.target.valueAsNumber })}
              />
            </label>
          ))}
          <button type="button" className="plain-button" onClick={() => changePlacement(defaultPlacement)}>
            Vratite na početni položaj
          </button>
        </>
      )}
    </div>
  );
}
