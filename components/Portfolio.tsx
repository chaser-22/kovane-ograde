import { defaultDesign, styles } from "../lib/catalog";
import { GateDrawing } from "./GateDrawing";

export const instagram = "https://www.instagram.com/kovaneogrademne/";

export function Brand() {
  return <a className="brand" href="#vrh" aria-label="Kovane Ograde Crna Gora, početak">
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
            <GateDrawing design={{ ...defaultDesign, style: style.id, finish: style.id === "privacy" ? "bronze" : "black" }} />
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

export function Craftsmanship() {
  return <section id="izrada" className="craft section">
    <div className="shell craft-grid">
      <figure className="craft-sheet">
        <div className="sheet-heading"><span>Studija detalja</span><span>SKICA / 01</span></div>
        <GateDrawing design={{ style: "classic", finish: "bronze", width: 300, height: 190 }} dimensions />
        <figcaption>Konceptualni crtež · kovani ornament</figcaption>
      </figure>
      <div>
        <p className="eyebrow"><span /> Izrada</p>
        <h2>Od skice<br /><em>do čelika.</em></h2>
        <p>Prvo se određuje odnos kapije, zida i prilaza. Zatim se crtež razrađuje kroz podjelu krila, ritam profila i završnu obradu.</p>
        <p>U studiju možete istražiti kako svaka od tih odluka mijenja izgled ulaza.</p>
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
