"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { defaultDesign, describeGate, fencePanels, finishes, mechanisms, postCaps, products, styles, type GateDesign, type Panel } from "../lib/catalog";
import { instagram } from "./Portfolio";
import { PropertyPreview } from "./PropertyPreview";
import { previewPng, type PropertyPhoto } from "../lib/property-photo";

import { buildModel } from "../lib/iron-model";
import { ModelViewport, defaultPlacement, defaultView } from "./ModelViewport";

type QuoteSelection = { design: GateDesign; image: string | null };
const modes = ["Dizajn", "Elementi", "Fotografija"] as const;
type Mode = typeof modes[number];

function ElementIcon({ kind }: { kind: keyof typeof postCaps | "none" | "scroll" | "diamond" }) {
  const cap = kind === "flat" || kind === "sphere" || kind === "pyramid";
  return <svg width="48" height="42" viewBox="0 0 48 42" aria-hidden="true" fill="none">
    {cap && <><path d="M17 25l13-3v14l-13 3z" fill="#534d41" /><path d="M13 21l17-4 6 5-18 5z" fill="#b9a17d" /><path d="M13 21l5 6v3l-5-5zm5 6 18-5v3l-18 5z" fill="#615440" /></>}
    {kind === "pyramid" && <><path d="M13 21l11-12 12 13-18 5z" fill="#8a7556" /><path d="M24 9l-6 18-5-6z" fill="#c7b38f" /></>}
    {kind === "sphere" && <><circle cx="24" cy="15" r="8" fill="#867459"/><circle cx="21" cy="12" r="3" fill="#c9b99a"/></>}
    {kind === "none" && <path d="M9 29l30-13" stroke="#766a59" strokeWidth="2"/>}
    {kind === "diamond" && <path d="M24 5l13 16-13 16-13-16z" stroke="#776043" strokeWidth="3" />}
    {kind === "scroll" && <path d="M6 32c14 3 19-4 18-14-1-12 18-14 18-4 0 7-11 8-10 1M42 8c-14-3-19 4-18 14 1 12-18 14-18 4 0-7 11-8 10-1" stroke="#776043" strokeWidth="2.6" />}
  </svg>;
}

function Dimension({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (value: number) => void;
}) {
  return <label className="dimension">
    <span>{label} <output>{value} cm</output></span>
    <input type="range" min={min} max={max} step="5" value={value}
      aria-label={label} aria-valuetext={`${value} centimetara`}
      onChange={(event) => onChange(event.currentTarget.valueAsNumber)} />
    <span className="range-limits"><small>{min} cm</small><small>{max} cm</small></span>
  </label>;
}

export function GateStudio({ onQuote }: { onQuote: (selection: QuoteSelection) => void }) {
  const [design, setDesign] = useState(defaultDesign);
  const [photo, setPhoto] = useState<PropertyPhoto | null>(null);
  const [view, setView] = useState(defaultView);
  const [placement, setPlacement] = useState(defaultPlacement);
  const [mode, setMode] = useState<Mode>("Dizajn");
  const [selected, setSelected] = useState(0);
  const [error, setError] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const model = useMemo(() => buildModel(design), [design]);
  const fence = design.product === "fence";
  const panels = fencePanels(design);
  const panel = fence ? panels[selected] : design;

  function editPanel(changes: Partial<Panel>) {
    if (fence) {
      setDesign({ ...design, panels: panels.map((item, index) => index === selected ? { ...item, ...changes } : item) });
    } else {
      setDesign({ ...design, ...changes });
    }
  }

  function placePhoto(value: PropertyPhoto | null) {
    setPhoto(value);
    setPlacement(defaultPlacement);
    if (value) stage.current?.scrollIntoView({ block: "nearest" });
  }

  function requestQuote() {
    try {
      onQuote({ design, image: photo ? previewPng(photo, placement, model, view) : null });
      setError("");
    } catch {
      setError("Prikaz se ne može sačuvati. Pokušajte ponovo ili uklonite fotografiju.");
    }
  }
  return <section id="studio" className="studio section">
    <div className="shell">
      <div className="section-head">
        <div><p className="eyebrow"><span /> Studio kapija i ograda</p><h2>Vaš ulaz,<br /><em>u tri dimenzije.</em></h2></div>
        <p>Oblikujte kapiju ili ogradu. Zatim provjerite kako se uklapa u vaš prilaz na fotografiji kuće.</p>
      </div>
      <div className="studio-grid">
        <div className="studio-drawing" ref={stage}>
          <div className="model-sheet">
            <div className="sheet-heading"><span>{mode === "Fotografija" && photo ? "Na fotografiji" : "3D model"}</span>
              <span>{fence ? "Ograda" : "Kapija"} · {design.width * (fence ? panels.length : 1)} × {design.height} cm</span></div>
            <ModelViewport panelCount={fence ? panels.length : 0} onSelect={index => {
              setSelected(index);
              setMode("Elementi");
            }} model={model} view={view} changeView={setView} photo={mode === "Fotografija" ? photo : null}
              placement={placement} changePlacement={setPlacement} description={describeGate(design)} />
            <div className="model-caption">
              <span>{mode === "Fotografija" && photo ? "Povucite model za pomjeranje" : fence ? "Izaberite polje klikom ili povucite za rotaciju" : "Povucite model za rotaciju"}</span>
              <button type="button" className="plain-button" onClick={() => setView(defaultView)}>Početni pogled</button>
            </div>
          </div>
          <div className="camera-controls">
            <label>Ugao pogleda <output>{view.yaw}°</output>
              <input aria-label="Ugao pogleda" type="range" min="-180" max="180" value={view.yaw}
                onChange={e => setView({ ...view, yaw:e.currentTarget.valueAsNumber })} />
            </label>
            <label>Visina pogleda <output>{view.pitch}°</output>
              <input aria-label="Visina pogleda" type="range" min="-10" max="55" value={view.pitch}
                onChange={e => setView({ ...view, pitch:e.currentTarget.valueAsNumber })} />
            </label>
            {!fence && <label>Otvorenost <output>{Math.round((view.open ?? 0)*100)}%</output>
              <input aria-label="Otvorenost" type="range" min="0" max="100" value={Math.round((view.open ?? 0)*100)}
                onChange={e => setView({ ...view, open:e.currentTarget.valueAsNumber / 100 })} />
            </label>}
          </div>
          <p>Konceptualni prikaz. Tehnički nacrt i cijena izrađuju se posebno.</p>
        </div>
        <div className="studio-controls">
          <div className="studio-modes" role="group" aria-label="Uređivanje modela">
            {modes.map(value => <button key={value} type="button" aria-pressed={mode === value}
              onClick={() => setMode(value)}>{value}</button>)}
          </div>
          {mode !== "Fotografija" && fence && <fieldset className="panel-picker">
            <legend>Polje ograde</legend>
            <div>{panels.map((_, i) => <button key={i} type="button" aria-pressed={selected === i}
              onClick={() => setSelected(i)}>Polje {i + 1}</button>)}
              <button type="button" disabled={panels.length >= 4} onClick={() => {
                setDesign({ ...design, panels: [...panels, { ...panel }] });
                setSelected(panels.length);
              }}>+ Dodajte polje</button>
              {panels.length > 1 && <button type="button" onClick={() => {
                setDesign({ ...design, panels: panels.filter((_, i) => i !== selected) });
                setSelected(Math.max(0, selected - 1));
              }}>Uklonite polje</button>}
            </div>
          </fieldset>}
          {mode === "Dizajn" && <>
          <fieldset>
            <legend>Šta oblikujete?</legend>
            <div className="style-options two-options">
              {products.map((product) => <label key={product.id}>
                <input type="radio" name="gate-product" checked={design.product === product.id}
                  onChange={() => { setSelected(0); setDesign({ ...design, product: product.id }); }} />
                <span>{product.name}</span>
              </label>)}
            </div>
          </fieldset>
          <fieldset>
            <legend>Stil</legend>
            <div className="style-options">
              {styles.map((style) => <label key={style.id}>
                <input type="radio" name="gate-style" checked={panel.style === style.id}
                  onChange={() => editPanel({ style: style.id, ornament: style.id === "classic" })} />
                <span>{style.name}</span>
              </label>)}
            </div>
          </fieldset>
          <fieldset>
            <legend>Završna obrada</legend>
            <div className="finish-options">
              {finishes.map((finish) => <label key={finish.id}>
                <input type="radio" name="gate-finish" checked={design.finish === finish.id}
                  onChange={() => setDesign({ ...design, finish: finish.id })} />
                <span className="finish-option"><i style={{ background: finish.color }} />{finish.name}</span>
              </label>)}
            </div>
          </fieldset>
          {design.product === "gate" && <fieldset>
            <legend>Otvaranje kapije</legend>
            <div className="style-options two-options">
              {mechanisms.map((mechanism) => <label key={mechanism.id}>
                <input type="radio" name="gate-mechanism" checked={design.mechanism === mechanism.id}
                  onChange={() => setDesign({ ...design, mechanism: mechanism.id })} />
                <span>{mechanism.name}</span>
              </label>)}
            </div>
          </fieldset>}
          <Dimension label={fence ? "Širina polja" : "Širina"} value={design.width} min={200} max={600} onChange={(width) => setDesign({ ...design, width })} />
          <Dimension label="Visina" value={design.height} min={100} max={250} onChange={(height) => setDesign({ ...design, height })} />
          <button type="button" className="button button-dark" onClick={() => setMode("Elementi")}>Odaberite elemente <span className="arrow-diagonal" aria-hidden="true" /></button>
          </>}
          {mode === "Elementi" && <>
            <fieldset><legend>Kapa stubova</legend>
              <div className="element-options">
                {(Object.keys(postCaps) as Array<keyof typeof postCaps>).map(cap => <button type="button" key={cap}
                  aria-pressed={(design.cap ?? "pyramid") === cap} onClick={() => setDesign({ ...design, cap })}>
                  <ElementIcon kind={cap} />{postCaps[cap]}</button>)}
              </div>
            </fieldset>
            <fieldset><legend>{fence ? `Ornament · polje ${selected + 1}` : "Ornament krila"}</legend>
              <div className="element-options">
                {(["none","scroll","diamond"] as const).map(motif => <button key={motif} type="button"
                  aria-pressed={(!panel.ornament ? "none" : panel.motif ?? "scroll") === motif}
                  onClick={() => editPanel({ ornament: motif !== "none", motif: motif === "diamond" ? "diamond" : "scroll" })}>
                  <ElementIcon kind={motif} />{{none:"Bez ukrasa",scroll:"Voluta",diamond:"Romb"}[motif]}</button>)}
              </div>
            </fieldset>
            <button type="button" className="button button-dark" onClick={() => setMode("Fotografija")}>
              Postavite na fotografiju <span className="arrow-diagonal" aria-hidden="true" />
            </button>
          </>}
          <div hidden={mode !== "Fotografija"}>
            <PropertyPreview photo={photo} onPhoto={placePhoto} placement={placement} changePlacement={setPlacement} />
          </div>
          <button type="button" className="quote-action" onClick={requestQuote}>Pripremite upit za ovaj dizajn <span aria-hidden="true" className="arrow-diagonal" /></button>
          {error && <p role="status">{error}</p>}
        </div>
      </div>
    </div>
  </section>;
}

export function Inquiry({ selection, heading }: {
  selection: QuoteSelection | null; heading: React.RefObject<HTMLHeadingElement | null>;
}) {
  const [status, setStatus] = useState("");
  const [manualCopy, setManualCopy] = useState("");
  const fallback = useRef<HTMLTextAreaElement>(null);

  async function copyInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const getValue = (name: string) => String(data.get(name) ?? "").trim();
    setManualCopy("");
    if (["name", "contact", "location", "message"].some((name) => !getValue(name))) {
      setStatus("Popunite sva polja za upit.");
      return;
    }
    const message = [
      "Upit za ponudu — Kovane Ograde MNE",
      `Ime: ${getValue("name")}`,
      `Kontakt: ${getValue("contact")}`,
      `Lokacija: ${getValue("location")}`,
      selection ? `Odabrani dizajn: ${describeGate(selection.design)}` : "",
      selection?.image ? "Prikaz na fotografiji pripremljen je kao PNG prilog." : "",
      `Poruka: ${getValue("message")}`,
    ].filter(Boolean).join("\n");
    try {
      await navigator.clipboard.writeText(message);
      setStatus("Upit je kopiran. Možete ga zalijepiti u poruku na Instagramu.");
    } catch {
      setManualCopy(message);
      setStatus("Označite i kopirajte tekst upita iz polja ispod.");
      requestAnimationFrame(() => { fallback.current?.focus(); fallback.current?.select(); });
    }
  }

  return <section id="kontakt" className="inquiry section">
    <div className="shell inquiry-grid">
      <div>
        <p className="eyebrow"><span /> Kontakt</p>
        <h2 tabIndex={-1} ref={heading}>Razgovarajmo<br /><em>o vašem ulazu.</em></h2>
        <p>Kopirajte detalje upita i pošaljite ih putem Instagrama. Ako ste dodali fotografiju, preuzmite i prikaz kao PNG prilog.</p>
        <a className="text-link" href={instagram}>Otvorite Instagram <span aria-hidden="true" className="arrow-diagonal" /></a>
      </div>
      <form onSubmit={copyInquiry}>
        <p className="selection" aria-live="polite">
          <strong>Odabrani dizajn</strong><br />{selection ? describeGate(selection.design) : "Odaberite dizajn u studiju ili opišite svoju ideju."}
        </p>
        <div className="form-grid">
          <label>Ime i prezime<input name="name" autoComplete="name" required maxLength={100} /></label>
          <label>Telefon ili e-mail<input name="contact" required maxLength={120} /></label>
        </div>
        <label>Lokacija<input name="location" autoComplete="address-level2" required maxLength={120} /></label>
        <label>Poruka<textarea name="message" rows={4} required maxLength={2000} /></label>
        <button className="button button-bronze">Kopirajte upit <span aria-hidden="true" className="arrow-diagonal" /></button>
        {selection?.image && <a className="text-link inquiry-download" download="kovane-ograde-koncept.png" href={selection.image}>
          Preuzmite prikaz (PNG)
        </a>}
        <p className="copy-status" role="status">{status}</p>
        {manualCopy && <label>Tekst upita<textarea ref={fallback} readOnly rows={7} value={manualCopy} /></label>}
      </form>
    </div>
  </section>;
}

export function StudioAndInquiry() {
  const heading = useRef<HTMLHeadingElement>(null);
  const [selection, setSelection] = useState<QuoteSelection | null>(null);
  return <>
    <GateStudio onQuote={(draft) => {
      setSelection(draft);
      window.location.hash = "kontakt";
      heading.current?.focus({ preventScroll: true });
    }} />
    <Inquiry selection={selection} heading={heading} />
  </>;
}
