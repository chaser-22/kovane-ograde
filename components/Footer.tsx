import { company } from "../lib/company";
import { ContactList, Logo, sections } from "./Brand";

export function Footer() {
  return (
    <footer className="footer" data-theme="dark">
      <div className="shell footer-top">
        <div className="footer-brand">
          <Logo size={240} />
          <p>Ograde, kapije i kovani namještaj. Izrada po mjeri i stručan dizajn.</p>
        </div>
        <nav aria-label="Navigacija u podnožju">
          {sections.map(([id, name]) => (
            <a key={id} href={`#${id}`}>
              {name}
            </a>
          ))}
        </nav>
        <ContactList />
      </div>
      <p className="footer-word" aria-hidden="true" data-split>
        {company.name}
      </p>
      <div className="shell footer-note">
        <span>
          {company.name} · {company.town} · Vizuali na stranici su konceptualni prikazi.
        </span>
        <a href="#vrh">Na vrh</a>
      </div>
    </footer>
  );
}
