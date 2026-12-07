import { Arrow, Brand, instagram, sections } from "./Brand";

export function Footer() {
  return (
    <footer className="footer" data-theme="dark">
      <div className="shell footer-top">
        <Brand />
        <nav aria-label="Navigacija u podnožju">
          {sections.map(([id, name]) => (
            <a key={id} href={`#${id}`}>
              {name}
            </a>
          ))}
        </nav>
        <a className="text-link" href={instagram}>
          Instagram <Arrow />
        </a>
      </div>
      <p className="footer-word" aria-hidden="true" data-split>
        Kovane Ograde
      </p>
      <div className="shell footer-note">
        <span>Kovane Ograde MNE · Prototip sa konceptualnim prikazima.</span>
        <a href="#vrh">Na vrh</a>
      </div>
    </footer>
  );
}
