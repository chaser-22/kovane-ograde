"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent, type RefObject } from "react";
import { company } from "../lib/company";
import { scrollToSection } from "../lib/motion";
import { workSrc, type Category, type Work } from "../lib/works";
import { Arrow, ContactList } from "./Brand";
import { Gallery, type Filter } from "./Gallery";
import { Ring } from "./Ring";
import { Services } from "./Services";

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
  selection: Work | null;
  heading: RefObject<HTMLHeadingElement | null>;
}) {
  const [status, setStatus] = useState("");
  const [manualCopy, setManualCopy] = useState("");
  const fallback = useRef<HTMLTextAreaElement>(null);

  async function prepareInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Enter in a field submits through the first button, the e-mail one.
    const copy = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "copy";
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    setManualCopy("");
    if (["name", "contact", "location", "message"].some((name) => !value(name))) {
      setStatus("Popunite sva polja za upit.");
      return;
    }
    const subject = `Upit za ponudu — ${company.name}`;
    const message = [
      subject,
      `Ime: ${value("name")}`,
      `Kontakt: ${value("contact")}`,
      `Lokacija: ${value("location")}`,
      selection ? `Sviđa mi se rad: ${selection.alt} (${location.origin}${workSrc(selection.id)})` : "",
      `Poruka: ${value("message")}`,
    ]
      .filter(Boolean)
      .join("\n");
    if (!copy) {
      const body = encodeURIComponent(message.replace(/\r?\n/g, "\r\n"));
      window.location.href = `mailto:${company.email}?subject=${encodeURIComponent(subject)}&body=${body}`;
      setStatus(
        `Otvara se vaša e-mail aplikacija. Upit je poslat tek kada ga tamo pošaljete. Ako se ništa ne otvori, kopirajte upit i pošaljite ga na ${company.email}.`,
      );
      return;
    }
    try {
      await navigator.clipboard.writeText(message);
      setStatus("Upit je kopiran. Zalijepite ga u e-mail ili u poruku na Instagramu.");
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
      <Image className="inquiry-backdrop" src="/hero/01.webp" alt="" fill sizes="100vw" />
      <div className="shell inquiry-grid">
        <div className="inquiry-intro">
          <p className="eyebrow">Kontakt</p>
          <h2 id="inquiry-title" tabIndex={-1} ref={heading}>
            Razgovarajmo <em>o vašoj ideji.</em>
          </h2>
          <p>
            Pošaljite upit e-mailom ili ga kopirajte za poruku na Instagramu. Možete nas i pozvati.
          </p>
          <ContactList />
          <p className="inquiry-privacy">
            Ova stranica ništa ne šalje niti čuva. Upit odlazi tek kada ga sami pošaljete.
          </p>
        </div>
        <form onSubmit={prepareInquiry}>
          <div className="selection" aria-live="polite">
            {selection && (
              <Image
                key={selection.id}
                src={workSrc(selection.id)}
                alt={selection.alt}
                width={selection.width}
                height={selection.height}
                sizes="(max-width: 900px) 90vw, 45vw"
              />
            )}
            <p>
              <strong>Odabrani rad</strong>
              {selection ? selection.alt : "Otvorite fotografiju među radovima ili opišite svoju ideju."}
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
            <button className="button button-bronze" name="channel" value="email" data-magnetic>
              Pošaljite e-mailom <Arrow />
            </button>
            <button className="button button-ghost" name="channel" value="copy">
              Kopirajte upit
            </button>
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

/** Everything that shows the work, joined so that a chosen photograph travels with the message. */
export function WorkAndInquiry() {
  const heading = useRef<HTMLHeadingElement>(null);
  const [selection, setSelection] = useState<Work | null>(null);
  const [filter, setFilter] = useState<Filter>("sve");

  function quote(work: Work) {
    setSelection(work);
    // The viewer has just closed: scroll once the page can move again.
    requestAnimationFrame(() => scrollToSection("kontakt", heading.current));
  }
  function pick(category: Category) {
    setFilter(category);
    scrollToSection("radovi");
  }

  return (
    <>
      <Ring onQuote={quote} />
      <div className="band" aria-hidden="true">
        <p>Kapije · Ograde · Stepeništa · Namještaj · Kapije · Ograde</p>
        <p>Izrada po mjeri · Stručan dizajn · Danilovgrad · Izrada po mjeri</p>
      </div>
      <Gallery filter={filter} onFilter={setFilter} onQuote={quote} />
      <Services onPick={pick} />
      <Inquiry selection={selection} heading={heading} />
    </>
  );
}
