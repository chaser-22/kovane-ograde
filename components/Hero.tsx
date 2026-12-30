import Image from "next/image";
import { Arrow } from "./Brand";

/** The first screen is the work itself: one large photograph and one thing to do. */
export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <Image
        className="hero-photo"
        src="/hero/terasa.webp"
        alt="Kovana ograda terase s pogledom na more"
        fill
        sizes="100vw"
        preload
      />
      <div className="shell hero-copy">
        <p className="eyebrow">Monte Kov · Danilovgrad</p>
        <h1 id="hero-title">
          <span className="line">
            <span>Kovano</span>
          </span>{" "}
          <span className="line">
            <em>po mjeri.</em>
          </span>
        </h1>
        <p>Kapije, ograde, stepeništa i kovani namještaj. Izrada po mjeri i stručan dizajn.</p>
        <a className="button button-paper" href="#kontakt">
          Zatražite ponudu <Arrow />
        </a>
      </div>
    </section>
  );
}
