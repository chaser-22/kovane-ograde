import Image from "next/image";

export function Beyond() {
  return (
    <section id="iza-kapije" className="beyond" data-theme="dark" aria-labelledby="beyond-title">
      <div className="beyond-frame" data-open>
        <Image
          src="/concepts/villa-railings.webp"
          alt="Balkonska i dvorišna ograda od tamnog metala uz kamenu vilu"
          fill
          sizes="100vw"
          data-parallax="7"
        />
      </div>
      <div className="shell beyond-copy">
        <p className="eyebrow">Iza kapije</p>
        <h2 id="beyond-title" data-split>
          Ulaz je <em>tek početak.</em>
        </h2>
        <p data-rise>Isti ritam metalnih profila povezuje kapiju, dvorišnu ogradu i balkon.</p>
      </div>
      <p className="concept-note">Konceptualni prikaz</p>
    </section>
  );
}
