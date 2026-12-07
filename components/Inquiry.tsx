"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent, type RefObject } from "react";
import { describeGate } from "../lib/catalog";
import { scrollToSection } from "../lib/motion";
import { Arrow, instagram } from "./Brand";
import { GateStudio, type QuoteSelection } from "./Studio";

type Field = HTMLInputElement | HTMLTextAreaElement;

// Native validation, worded in the page language instead of the browser's.
const required = {
  required: true,
  onInvalid: (event: FormEvent<Field>) => event.currentTarget.setCustomValidity("Popunite ovo polje."),
  onInput: (event: FormEvent<Field>) => event.currentTarget.setCustomValidity(""),
};

function Inquiry({
  selection,
  heading,
}: {
  selection: QuoteSelection | null;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const [status, setStatus] = useState("");
  const [manualCopy, setManualCopy] = useState("");
  const fallback = useRef<HTMLTextAreaElement>(null);

  async function copyInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    setManualCopy("");
    if (["name", "contact", "location", "message"].some((name) => !value(name))) {
      setStatus("Popunite sva polja za upit.");
      return;
    }
    const message = [
      "Upit za ponudu — Kovane Ograde MNE",
      `Ime: ${value("name")}`,
      `Kontakt: ${value("contact")}`,
      `Lokacija: ${value("location")}`,
      selection ? `Odabrani dizajn: ${describeGate(selection.design)}` : "",
      selection?.image ? "Prikaz na fotografiji pripremljen je kao PNG prilog." : "",
      `Poruka: ${value("message")}`,
    ]
      .filter(Boolean)
      .join("\n");
    try {
      await navigator.clipboard.writeText(message);
      setStatus("Upit je kopiran. Možete ga zalijepiti u poruku na Instagramu.");
    } catch {
      setManualCopy(message);
      setStatus("Označite i kopirajte tekst upita iz polja ispod.");
      requestAnimationFrame(() => {
        fallback.current?.focus();
        fallback.current?.select();
      });
    }
  }

  return (
    <section id="kontakt" className="inquiry" data-theme="dark" aria-labelledby="inquiry-title">
      <Image className="inquiry-backdrop" src="/concepts/adriatic-villa.webp" alt="" fill sizes="100vw" />
      <div className="shell inquiry-grid">
        <div className="inquiry-intro">
          <p className="eyebrow">Kontakt</p>
          <h2 id="inquiry-title" tabIndex={-1} ref={heading}>
            Razgovarajmo <em>o vašem ulazu.</em>
          </h2>
          <p>
            Kopirajte detalje upita i pošaljite ih putem Instagrama. Ako ste dodali fotografiju, preuzmite i prikaz kao
            PNG prilog.
          </p>
          <a className="text-link" href={instagram}>
            Otvorite Instagram <Arrow />
          </a>
          <p className="inquiry-privacy">Podaci ostaju u vašem pregledaču. Ova stranica ništa ne šalje niti čuva.</p>
        </div>
        <form onSubmit={copyInquiry}>
          <div className="selection" aria-live="polite">
            {selection?.still && (
              <Image src={selection.still} alt="Vaš odabrani dizajn" width={720} height={445} unoptimized />
            )}
            <p>
              <strong>Odabrani dizajn</strong>
              {selection ? describeGate(selection.design) : "Odaberite dizajn u studiju ili opišite svoju ideju."}
            </p>
          </div>
          <div className="form-grid">
            <label className="field">
              <span>Ime i prezime</span>
              <input name="name" autoComplete="name" maxLength={100} {...required} />
            </label>
            <label className="field">
              <span>Telefon ili e-mail</span>
              <input name="contact" maxLength={120} {...required} />
            </label>
          </div>
          <label className="field">
            <span>Lokacija</span>
            <input name="location" autoComplete="address-level2" maxLength={120} {...required} />
          </label>
          <label className="field">
            <span>Poruka</span>
            <textarea name="message" rows={4} maxLength={2000} data-lenis-prevent {...required} />
          </label>
          <div className="inquiry-actions">
            <button className="button button-bronze" data-magnetic>
              Kopirajte upit <Arrow />
            </button>
            {selection?.image && (
              <a className="text-link" download="kovane-ograde-koncept.png" href={selection.image}>
                Preuzmite prikaz (PNG)
              </a>
            )}
          </div>
          <p className="copy-status" role="status">
            {status}
          </p>
          {manualCopy && (
            <label className="field">
              <span>Tekst upita</span>
              <textarea ref={fallback} readOnly rows={7} value={manualCopy} data-lenis-prevent />
            </label>
          )}
        </form>
      </div>
    </section>
  );
}

export function StudioAndInquiry() {
  const heading = useRef<HTMLHeadingElement>(null);
  const [selection, setSelection] = useState<QuoteSelection | null>(null);
  return (
    <>
      <GateStudio
        onQuote={(draft) => {
          setSelection(draft);
          scrollToSection("kontakt", heading.current);
        }}
      />
      <Inquiry selection={selection} heading={heading} />
    </>
  );
}
