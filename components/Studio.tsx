"use client";

import { useRef, useState, type FormEvent } from "react";
import { defaultDesign, describeGate, finishes, styles, type GateDesign } from "../lib/catalog";
import { GateDrawing } from "./GateDrawing";
import { instagram } from "./Portfolio";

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

export function GateStudio({ onQuote }: { onQuote: (design: GateDesign) => void }) {
  const [design, setDesign] = useState(defaultDesign);
  return <section id="studio" className="studio section">
    <div className="shell">
      <div className="section-head">
        <div><p className="eyebrow"><span /> Interaktivni studio</p><h2>Kapija po<br /><em>vašoj mjeri.</em></h2></div>
        <p>Odaberite stil, završnu obradu i dimenzije. Skica se mijenja dok podešavate detalje.</p>
      </div>
      <div className="studio-grid">
        <div className="studio-drawing">
          <div className="sheet-heading"><span>Prednji izgled</span><span>{styles.find(({ id }) => id === design.style)?.name}</span></div>
          <div className="drawing-body"><GateDrawing design={design} dimensions /></div>
          <p>Konceptualna skica za razgovor o dizajnu. Tehnički nacrt i cijena izrađuju se posebno.</p>
        </div>
        <div className="studio-controls">
          <fieldset>
            <legend>Stil kapije</legend>
            <div className="style-options">
              {styles.map((style) => <label key={style.id}>
                <input type="radio" name="gate-style" checked={design.style === style.id}
                  onChange={() => setDesign({ ...design, style: style.id })} />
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
          <Dimension label="Širina" value={design.width} min={200} max={600} onChange={(width) => setDesign({ ...design, width })} />
          <Dimension label="Visina" value={design.height} min={100} max={250} onChange={(height) => setDesign({ ...design, height })} />
          <button type="button" className="button button-dark" onClick={() => onQuote(design)}>
            Zatražite ponudu za ovu kapiju <span aria-hidden="true" className="arrow-diagonal" />
          </button>
        </div>
      </div>
    </div>
  </section>;
}

export function Inquiry({ selection, heading }: {
  selection: GateDesign | null; heading: React.RefObject<HTMLHeadingElement | null>;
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
      "Upit za kapiju — Kovane Ograde MNE",
      `Ime: ${getValue("name")}`,
      `Kontakt: ${getValue("contact")}`,
      `Lokacija: ${getValue("location")}`,
      selection ? `Odabrana kapija: ${describeGate(selection)}` : "",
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
        <p>Pripremite upit, kopirajte ga i pošaljite direktno putem Instagrama.</p>
        <a className="text-link" href={instagram}>Otvorite Instagram <span aria-hidden="true" className="arrow-diagonal" /></a>
      </div>
      <form onSubmit={copyInquiry}>
        <p className="selection" aria-live="polite">
          <strong>Odabrani dizajn</strong><br />{selection ? describeGate(selection) : "Odaberite kapiju u studiju ili opišite svoju ideju."}
        </p>
        <div className="form-grid">
          <label>Ime i prezime<input name="name" autoComplete="name" required maxLength={100} /></label>
          <label>Telefon ili e-mail<input name="contact" required maxLength={120} /></label>
        </div>
        <label>Lokacija<input name="location" autoComplete="address-level2" required maxLength={120} /></label>
        <label>Poruka<textarea name="message" rows={4} required maxLength={2000} /></label>
        <button className="button button-bronze">Kopirajte upit <span aria-hidden="true" className="arrow-diagonal" /></button>
        <p className="copy-status" role="status">{status}</p>
        {manualCopy && <label>Tekst upita<textarea ref={fallback} readOnly rows={7} value={manualCopy} /></label>}
      </form>
    </div>
  </section>;
}

export function StudioAndInquiry() {
  const heading = useRef<HTMLHeadingElement>(null);
  const [selection, setSelection] = useState<GateDesign | null>(null);
  return <>
    <GateStudio onQuote={(design) => {
      setSelection(design);
      window.location.hash = "kontakt";
      heading.current?.focus({ preventScroll: true });
    }} />
    <Inquiry selection={selection} heading={heading} />
  </>;
}
