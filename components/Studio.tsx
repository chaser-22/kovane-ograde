"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  barProfiles,
  barWidths,
  defaultDesign,
  describeGate,
  fencePanels,
  finishes,
  mechanisms,
  memberCount as countMembers,
  ornamentCount as countOrnaments,
  postCaps,
  products,
  styles,
  type BarProfile,
  type Finish,
  type GateDesign,
  type GateStyle,
  type Member,
  type Motif,
  type Panel,
} from "../lib/catalog";
import { buildModel } from "../lib/iron-model";
import { previewPng, type PropertyPhoto } from "../lib/property-photo";
import type { Ambience } from "../lib/showroom/scene";
import { Arrow } from "./Brand";
import { defaultPlacement, defaultView, ModelViewport, type StageCapture } from "./ModelViewport";
import { PropertyPreview } from "./PropertyPreview";

export type QuoteSelection = { design: GateDesign; image: string | null; still: string | null };
const modes = ["Dizajn", "Elementi", "Fotografija"] as const;
type Mode = (typeof modes)[number];

function ElementIcon({ kind }: { kind: keyof typeof postCaps | "none" | "scroll" | "diamond" }) {
  return <Image alt="" width={86} height={60} src={`/showroom/part-${kind}.webp`} />;
}

function Dimension({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="dimension">
      <span>
        {label}{" "}
        <output>
          {value}
          <small> cm</small>
        </output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step="5"
        value={value}
        aria-label={label}
        aria-valuetext={`${value} centimetara`}
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
      <span className="range-limits">
        <small>{min}</small>
        <small>{max}</small>
      </span>
    </label>
  );
}

export function GateStudio({ onQuote }: { onQuote: (selection: QuoteSelection) => void }) {
  const [design, setDesign] = useState(defaultDesign);
  const [photo, setPhoto] = useState<PropertyPhoto | null>(null);
  const [view, setView] = useState(defaultView);
  const [placement, setPlacement] = useState(defaultPlacement);
  const [mode, setMode] = useState<Mode>("Dizajn");
  const [selected, setSelected] = useState(0);
  const [ambience, setAmbience] = useState<Ambience>("day");
  const [measures, setMeasures] = useState(false);
  const [memberIndex, setMemberIndex] = useState(1);
  const [ornamentIndex, setOrnamentIndex] = useState(0);
  const [error, setError] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const capture = useRef<StageCapture | null>(null);
  const model = useMemo(() => buildModel(design), [design]);
  const options = useMemo(() => ({ ambience, measures }), [ambience, measures]);

  const fence = design.product === "fence";
  const panels = fencePanels(design);
  const panel = fence ? panels[selected] : design;
  const ornamentCount = countOrnaments(design);
  const slot = fence ? Math.min(ornamentIndex, ornamentCount) : 0;
  const privacy = panel.style === "privacy";
  const memberCount = countMembers(design, panel);
  const number = Math.min(memberIndex, memberCount);
  const memberKey = `${panel.style}-${number}`;
  const member = panel.members?.[memberKey] ?? {};
  const photoMode = mode === "Fotografija" && !!photo;
  const open = (view.open ?? 0) > 0.5;

  // The collection section can hand a concept straight to the Studio.
  useEffect(() => {
    function preset(event: Event) {
      const { style, finish } = (event as CustomEvent<{ style: GateStyle; finish: Finish }>).detail;
      setDesign((current) => ({
        ...current,
        product: "gate",
        style,
        finish,
        ornament: style === "classic",
        ornaments: undefined,
      }));
      setMode("Dizajn");
      setSelected(0);
    }
    window.addEventListener("studio:preset", preset);
    return () => window.removeEventListener("studio:preset", preset);
  }, []);

  function editPanel(changes: Partial<Panel>) {
    if (fence) {
      setDesign({ ...design, panels: panels.map((item, i) => (i === selected ? { ...item, ...changes } : item)) });
    } else setDesign({ ...design, ...changes });
  }

  function editMember(change: Member) {
    editPanel({ members: { ...panel.members, [memberKey]: { ...member, ...change } } });
  }

  function placePhoto(value: PropertyPhoto | null) {
    setPhoto(value);
    setPlacement(defaultPlacement);
    if (value) stage.current?.scrollIntoView({ block: "nearest" });
  }

  function requestQuote() {
    try {
      onQuote({
        design,
        image: photo ? (capture.current?.photo(photo) ?? previewPng(photo, placement, model, view)) : null,
        still: capture.current?.thumbnail() ?? null,
      });
      setError("");
    } catch {
      setError("Prikaz se ne može sačuvati. Pokušajte ponovo ili uklonite fotografiju.");
    }
  }

  return (
    <section id="studio" className="studio" data-theme="light" aria-labelledby="studio-title">
      <div className="studio-head">
        <div>
          <p className="eyebrow">Studio kapija i ograda</p>
          <h2 id="studio-title" data-split>
            Dizajnirajte <em>svoju kapiju.</em>
          </h2>
        </div>
        <p data-rise>Oblikujte kapiju ili ogradu. Zatim provjerite kako se uklapa u vaš prilaz na fotografiji kuće.</p>
      </div>
      <div className="studio-grid">
        <div className="studio-stage">
          <div className="stage-frame" ref={stage} data-ambience={photoMode ? "day" : ambience}>
            <div className="stage-top">
              <span>{photoMode ? "Na fotografiji" : "3D model"}</span>
              <span>
                {fence ? "Ograda" : "Kapija"} · {design.width * (fence ? panels.length : 1)} × {design.height} cm
              </span>
            </div>
            <ModelViewport
              panelCount={fence ? panels.length : 0}
              onSelect={(index) => {
                setSelected(index);
                setMode("Elementi");
              }}
              design={design}
              capture={capture}
              model={model}
              view={view}
              changeView={setView}
              photo={photoMode ? photo : null}
              placement={placement}
              changePlacement={setPlacement}
              description={describeGate(design)}
              options={options}
            />
            <div className="stage-tools">
              {!fence && (
                <button type="button" className="chip chip-strong" onClick={() => setView({ ...view, open: open ? 0 : 1 })}>
                  {open ? "Zatvorite kapiju" : "Otvorite kapiju"}
                </button>
              )}
              {!photoMode && (
                <>
                  <button type="button" className="chip" aria-pressed={measures} onClick={() => setMeasures(!measures)}>
                    Mjere
                  </button>
                  <span className="chip-group" role="group" aria-label="Ambijent">
                    {(["day", "dusk"] as const).map((value) => (
                      <button
                        key={value}
                        type="button"
                        className="chip"
                        aria-pressed={ambience === value}
                        onClick={() => setAmbience(value)}
                      >
                        {value === "day" ? "Dan" : "Veče"}
                      </button>
                    ))}
                  </span>
                </>
              )}
              <button type="button" className="chip chip-reset" onClick={() => setView(defaultView)}>
                Početni pogled
              </button>
            </div>
          </div>
          <p className="stage-hint">
            {photoMode
              ? "Izaberite alat i povucite po fotografiji"
              : fence
                ? "Izaberite polje klikom ili povucite za rotaciju"
                : "Povucite model za rotaciju"}
          </p>
          <details className="view-settings">
            <summary>Podešavanje pogleda</summary>
            <div className="camera-controls">
              {mode !== "Fotografija" && (
                <>
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={!!view.detail}
                    onClick={() => setView({ ...view, detail: !view.detail })}
                  >
                    Detalj spoja
                  </button>
                  <label>
                    Uvećanje
                    <input
                      aria-label="Uvećanje"
                      type="range"
                      min=".65"
                      max="2.8"
                      step=".05"
                      value={view.zoom ?? 1}
                      onChange={(e) => setView({ ...view, zoom: e.currentTarget.valueAsNumber })}
                    />
                  </label>
                </>
              )}
              <label>
                Ugao pogleda <output>{view.yaw}°</output>
                <input
                  aria-label="Ugao pogleda"
                  type="range"
                  min="-180"
                  max="180"
                  value={view.yaw}
                  onChange={(e) => setView({ ...view, yaw: e.currentTarget.valueAsNumber })}
                />
              </label>
              <label>
                Visina pogleda <output>{view.pitch}°</output>
                <input
                  aria-label="Visina pogleda"
                  type="range"
                  min="-10"
                  max="55"
                  value={view.pitch}
                  onChange={(e) => setView({ ...view, pitch: e.currentTarget.valueAsNumber })}
                />
              </label>
              {!fence && (
                <label>
                  Otvorenost <output>{Math.round((view.open ?? 0) * 100)}%</output>
                  <input
                    aria-label="Otvorenost"
                    type="range"
                    min="0"
                    max="100"
                    value={Math.round((view.open ?? 0) * 100)}
                    onChange={(e) => setView({ ...view, open: e.currentTarget.valueAsNumber / 100 })}
                  />
                </label>
              )}
            </div>
          </details>
          <p className="stage-note">Konceptualni prikaz. Tehnički nacrt i cijena izrađuju se posebno.</p>
        </div>

        <div className="studio-controls">
          <div className="studio-modes" role="group" aria-label="Uređivanje modela">
            {modes.map((value, i) => (
              <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)}>
                <small aria-hidden="true">0{i + 1}</small>
                {value}
              </button>
            ))}
          </div>

          {mode !== "Fotografija" && fence && (
            <fieldset className="panel-picker">
              <legend>Polje ograde</legend>
              <div>
                {panels.map((_, i) => (
                  <button key={i} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)}>
                    Polje {i + 1}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={panels.length >= 4}
                  onClick={() => {
                    setDesign({ ...design, panels: [...panels, { ...panel }] });
                    setSelected(panels.length);
                  }}
                >
                  + Dodajte polje
                </button>
                {panels.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDesign({ ...design, panels: panels.filter((_, i) => i !== selected) });
                      setSelected(Math.max(0, selected - 1));
                    }}
                  >
                    Uklonite polje
                  </button>
                )}
              </div>
            </fieldset>
          )}

          {mode === "Dizajn" && (
            <>
              <fieldset>
                <legend>Predmet</legend>
                <div className="segmented">
                  {products.map((product) => (
                    <label key={product.id}>
                      <input
                        type="radio"
                        name="gate-product"
                        checked={design.product === product.id}
                        onChange={() => {
                          setSelected(0);
                          setDesign({ ...design, product: product.id });
                        }}
                      />
                      <span>{product.name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Kolekcija</legend>
                <div className="style-cards">
                  {styles.map((style) => (
                    <label key={style.id}>
                      <input
                        type="radio"
                        name="gate-style"
                        checked={panel.style === style.id}
                        onChange={() => editPanel({ style: style.id, ornament: style.id === "classic" })}
                      />
                      <span>
                        <Image src={`/showroom/concept-${style.id}.webp`} alt="" width={144} height={96} sizes="(max-width: 960px) 33vw, 130px" />
                        <b>{style.name}</b>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Završna obrada</legend>
                <div className="swatches">
                  {finishes.map((finish) => (
                    <label key={finish.id}>
                      <input
                        type="radio"
                        name="gate-finish"
                        checked={design.finish === finish.id}
                        onChange={() => setDesign({ ...design, finish: finish.id })}
                      />
                      <span>
                        <i
                          style={{
                            background: `radial-gradient(circle at 32% 28%, ${finish.shine}, ${finish.color} 56%, #0d0e0b 130%)`,
                          }}
                        />
                        {finish.name}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {design.product === "gate" && (
                <fieldset>
                  <legend>Otvaranje kapije</legend>
                  <div className="segmented">
                    {mechanisms.map((mechanism) => (
                      <label key={mechanism.id}>
                        <input
                          type="radio"
                          name="gate-mechanism"
                          checked={design.mechanism === mechanism.id}
                          onChange={() => setDesign({ ...design, mechanism: mechanism.id })}
                        />
                        <span>{mechanism.name}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              <div className="measure-pair">
                <Dimension
                  label={fence ? "Širina polja" : "Širina"}
                  value={design.width}
                  min={200}
                  max={600}
                  onChange={(width) => setDesign({ ...design, width })}
                />
                <Dimension
                  label="Visina"
                  value={design.height}
                  min={100}
                  max={250}
                  onChange={(height) => setDesign({ ...design, height })}
                />
              </div>
              <button type="button" className="button button-outline" onClick={() => setMode("Elementi")}>
                Odaberite elemente <Arrow />
              </button>
            </>
          )}

          {mode === "Elementi" && (
            <>
              {fence && (
                <fieldset className="member-editor">
                  <legend>{privacy ? "Pojedinačne lamele" : "Pojedinačne šipke"}</legend>
                  <label>
                    Element u polju
                    <select value={number} onChange={(e) => setMemberIndex(Number(e.target.value))}>
                      {Array.from({ length: memberCount }, (_, i) => (
                        <option key={i} value={i + 1}>
                          {privacy ? "Lamela" : "Šipka"} {i + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!privacy && (
                    <label>
                      Tip šipke
                      <select
                        value={member.profile ?? ""}
                        onChange={(e) => editMember({ profile: (e.target.value || undefined) as BarProfile | undefined })}
                      >
                        <option value="">Standardna</option>
                        {Object.entries(barProfiles).map(([id, name]) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    {privacy ? "Visina lamele" : "Širina profila"}
                    <select
                      value={member.thickness ?? ""}
                      onChange={(e) => editMember({ thickness: e.target.value ? Number(e.target.value) : undefined })}
                    >
                      <option value="">Standardna</option>
                      {(privacy ? [35, 50, 65, 75] : barWidths).map((mm) => (
                        <option key={mm} value={mm}>
                          {mm} mm
                        </option>
                      ))}
                    </select>
                  </label>
                  {!privacy && (
                    <div className="checks">
                      {(["tip", "collar"] as const).map((key) => (
                        <label key={key}>
                          <input
                            type="checkbox"
                            checked={member[key] ?? panel.style === "classic"}
                            onChange={(e) => editMember({ [key]: e.target.checked })}
                          />
                          {key === "tip" ? "Kovani šiljak" : "Bronzani prstenovi"}
                        </label>
                      ))}
                    </div>
                  )}
                </fieldset>
              )}
              <fieldset>
                <legend>Kapa stubova</legend>
                <div className="element-options">
                  {(Object.keys(postCaps) as Array<keyof typeof postCaps>).map((cap) => (
                    <button
                      type="button"
                      key={cap}
                      aria-pressed={(design.cap ?? "pyramid") === cap}
                      onClick={() => setDesign({ ...design, cap })}
                    >
                      <ElementIcon kind={cap} />
                      {postCaps[cap]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>{fence ? `Ornament · polje ${selected + 1}` : "Ornament krila"}</legend>
                {fence && (
                  <label className="ornament-position">
                    Položaj ukrasa
                    <select value={slot} onChange={(e) => setOrnamentIndex(Number(e.target.value))}>
                      <option value={0}>Svi ukrasi u polju</option>
                      {Array.from({ length: ornamentCount }, (_, i) => (
                        <option key={i} value={i + 1}>
                          Ukras {i + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="element-options">
                  {(["none", "scroll", "diamond"] as const).map((motif) => (
                    <button
                      key={motif}
                      type="button"
                      aria-pressed={
                        ((slot ? panel.ornaments?.[slot] : undefined) ??
                          (!panel.ornament ? "none" : (panel.motif ?? "scroll"))) === motif
                      }
                      onClick={() =>
                        slot
                          ? editPanel({ ornaments: { ...panel.ornaments, [slot]: motif as Motif } })
                          : editPanel({
                              ornaments: undefined,
                              ornament: motif !== "none",
                              motif: motif === "diamond" ? "diamond" : "scroll",
                            })
                      }
                    >
                      <ElementIcon kind={motif} />
                      {{ none: "Bez ukrasa", scroll: "Voluta", diamond: "Romb" }[motif]}
                    </button>
                  ))}
                </div>
              </fieldset>
              <button type="button" className="button button-outline" onClick={() => setMode("Fotografija")}>
                Postavite na fotografiju <Arrow />
              </button>
            </>
          )}

          <div hidden={mode !== "Fotografija"}>
            <PropertyPreview photo={photo} onPhoto={placePhoto} placement={placement} changePlacement={setPlacement} />
          </div>
          <button type="button" className="button button-iron quote-action" onClick={requestQuote}>
            Pripremite upit za ovaj dizajn <Arrow />
          </button>
          {error && <p role="status">{error}</p>}
        </div>
      </div>
    </section>
  );
}
