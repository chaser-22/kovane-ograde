import Image from "next/image";
import { defaultDesign, styles } from "../lib/catalog";
import { GateDrawing } from "./GateDrawing";

export const instagram = "https://www.instagram.com/kovaneogrademne/";

export function Brand() {
  return <a className="brand" href="#vrh">
    <svg viewBox="0 0 42 39" width="40" height="37" aria-hidden="true" fill="none" stroke="currentColor">
      <path d="M2 36V14L21 3l19 11v22H2Zm19 0V3M8 36V19l7-4v21m19 0V19l-7-4v21" />
    </svg>
    <span>KOVANE OGRADE<small>CRNA GORA</small></span>
  </a>;
}

export function Collection() {
  return <section id="radovi" className="section collection">
    <div className="shell">
      <div className="section-head">
        <div><p className="eyebrow"><span /> Kolekcija koncepata</p><h2>Tri karaktera.<br /><em>Jedan prag.</em></h2></div>
        <p>Od suzdržane geometrije do kovanog ornamenta. Tri načina da oblikujete prvi pogled na svoj dom.</p>
      </div>
      <div className="collection-grid">
        {styles.map((style, index) => <article key={style.id}>
          <div className={`collection-scene scene-${style.id}`}>
            <div className="scene-wall" />
            <GateDrawing design={{ ...defaultDesign, style: style.id, ornament: style.id === "classic", finish: style.id === "privacy" ? "bronze" : "black" }} />
            <small>Konceptualni prikaz</small>
          </div>
          <div className="collection-caption">
            <span className="eyebrow">0{index + 1} / {style.name}</span>
            <h3>{style.title}</h3>
            <p>{style.description}</p>
          </div>
        </article>)}
      </div>
    </div>
  </section>;
}

export function PropertyTour() {
  return <section id="iza-kapije" className="property-tour" aria-labelledby="property-tour-title">
    <Image src="/concepts/villa-railings.webp" alt="Balkonska i dvorišna ograda od tamnog metala uz kamenu vilu"
      width={1400} height={933} sizes="100vw" />
    <div className="shell property-tour-copy">
      <p className="eyebrow"><span /> Iza kapije</p>
      <h2 id="property-tour-title">Ulaz je<br /><em>tek početak.</em></h2>
      <p>Isti ritam metalnih profila povezuje kapiju, dvorišnu ogradu i balkon.</p>
    </div>
    <p className="property-tour-note">Konceptualni prikaz</p>
  </section>;
}

export function Craftsmanship() {
  return <section id="izrada" className="craft section">
    <div className="shell craft-grid">
      <figure className="workshop-image">
        <Image src="/concepts/workshop.webp" alt="Varnice pri obradi čeličnog ornamenta na radnom stolu"
          width={1200} height={675} sizes="(max-width: 700px) 100vw, 55vw" />
        <figcaption>Ilustracija obrade čelika</figcaption>
      </figure>
      <div>
        <p className="eyebrow"><span /> Radionica</p>
        <h2>Od skice<br /><em>do čelika.</em></h2>
        <ol className="craft-steps">
          <li><strong>Mjera i skica</strong><span>Proporcije kapije polaze od širine prilaza, visine zida i načina otvaranja.</span></li>
          <li><strong>Oblikovanje čelika</strong><span>Profili i ornamenti formiraju se, povezuju i obrađuju kako bi spojevi pratili ritam crteža.</span></li>
          <li><strong>Završna obrada</strong><span>Površina i ton određuju kako metal izgleda uz kamen, drvo i fasadu.</span></li>
        </ol>
        <a className="text-link" href="#studio">Isprobajte studio <span aria-hidden="true" className="arrow-diagonal" /></a>
      </div>
    </div>
  </section>;
}

export function Footer() {
  return <footer className="footer">
    <div className="shell footer-main"><Brand />
      <nav aria-label="Navigacija u podnožju">
        <a href="#radovi">Radovi</a><a href="#izrada">Izrada</a><a href="#studio">Studio</a><a href="#kontakt">Kontakt</a>
      </nav>
      <a className="text-link" href={instagram}>Instagram <span aria-hidden="true" className="arrow-diagonal" /></a>
    </div>
    <div className="shell footer-note">Kovane Ograde MNE · Prototip sa konceptualnim prikazima.</div>
  </footer>;
}
