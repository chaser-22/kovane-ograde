const steps = [
  { title: "Izaberite rad", text: "Otvorite fotografiju koja vam se sviđa ili nam opišite svoju zamisao." },
  { title: "Pošaljite upit", text: "E-mailom, porukom na Instagramu ili pozivom. Navedite lokaciju." },
  { title: "Dogovorite detalje", text: "O mjerama, izradi i roku razgovarate direktno s nama." },
];

export function Order() {
  return (
    <section className="order" aria-labelledby="order-title">
      <div className="shell">
        <p className="eyebrow">Od ideje do upita</p>
        <h2 id="order-title" data-split>
          Kako <em>naručiti.</em>
        </h2>
        <ol>
          {steps.map((step, i) => (
            <li key={step.title} data-rise>
              <small aria-hidden="true">0{i + 1}</small>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
        <ul className="promises">
          <li data-rise>Izrada po mjeri</li>
          <li data-rise>Stručan dizajn</li>
          <li data-rise>Dugogodišnje iskustvo</li>
        </ul>
      </div>
    </section>
  );
}
