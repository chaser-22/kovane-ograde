// A draughtsman's elevation of one scroll ornament, computed from the same
// spiral the 3D kit forges.
function spiral(cx: number, cy: number, size: number, mirror: number, flip: number) {
  return Array.from({ length: 49 }, (_, i) => {
    const t = i / 48,
      angle = t * Math.PI * 2.35,
      radius = size * (1 - 0.89 * t);
    const x = cx + mirror * (size - radius * Math.cos(angle)),
      y = cy - flip * radius * Math.sin(angle);
    return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("");
}

function Drafting() {
  const bars = [60, 150, 240, 330, 420, 510, 600];
  return (
    <svg viewBox="0 0 660 520" fill="none" stroke="currentColor" aria-hidden="true">
      <g strokeWidth=".6" opacity=".45">
        <path data-stroke d="M330 8V500M20 262H640" strokeDasharray="none" />
        <circle data-stroke cx="236" cy="262" r="94" />
        <circle data-stroke cx="424" cy="262" r="94" />
        <circle data-stroke cx="330" cy="262" r="188" />
      </g>
      <g strokeWidth="1.2">
        <path data-stroke d="M40 138C180 128 220 52 330 52s150 76 290 86" />
        <path data-stroke d="M40 154C180 144 220 68 330 68s150 76 290 86" />
        {bars.map((x) => (
          <path data-stroke key={x} d={`M${x - 4} 440V${x === 330 ? 68 : 150}M${x + 4} 440V${x === 330 ? 68 : 150}`} />
        ))}
        <path data-stroke d="M40 440H620M40 456H620M40 398H620" />
        <path data-stroke d="M40 138V456M620 138V456" />
      </g>
      <g strokeWidth="2.2">
        <path data-stroke d={spiral(330, 262, 82, -1, 1)} />
        <path data-stroke d={spiral(330, 262, 82, 1, 1)} />
        <path data-stroke d={spiral(330, 262, 52, -1, -1)} />
        <path data-stroke d={spiral(330, 262, 52, 1, -1)} />
      </g>
      <g strokeWidth=".8">
        <path data-stroke d="M40 486H620M40 478v16M620 478v16M648 52V456M640 52h16M640 456h16" />
      </g>
      <g fill="currentColor" stroke="none" fontSize="13" letterSpacing="2">
        <text x="330" y="510" textAnchor="middle">
          ŠIRINA
        </text>
        <text transform="translate(636 270) rotate(-90)" textAnchor="middle">
          VISINA
        </text>
      </g>
    </svg>
  );
}

const band = ["Kapije", "Ograde", "Skica", "Čelik", "Završnica", "Crna", "Antracit", "Bronza", "Slonovača"];

export function Manifest() {
  return (
    <section className="manifest" data-theme="light" aria-labelledby="manifest-title">
      <div className="shell">
        <p className="eyebrow">Prvi pogled na dom</p>
        <h2 id="manifest-title" data-words>
          Više od ograde. <em>Potpis vašeg doma.</em>
        </h2>
        <div className="manifest-grid">
          <figure className="drafting" data-draw>
            <Drafting />
            <figcaption>Konceptualna skica ornamenta</figcaption>
          </figure>
          <div className="manifest-copy">
            <p className="lead" data-rise>
              Kapija je prvo što gost vidi i posljednje što se zatvori za vama.
            </p>
            <p data-rise>
              Zato njen ritam, visina i ton zaslužuju istu pažnju kao fasada. Pogledajte tri karaktera, pratite put od
              skice do čelika i složite svoj ulaz u Studiju.
            </p>
            <a className="text-link" href="#radovi" data-rise>
              Pogledajte koncepte
            </a>
          </div>
        </div>
      </div>
      <div className="marquee" aria-hidden="true">
        <div data-marquee>
          {[...band, ...band].map((word, i) => (
            <span key={i}>{word}</span>
          ))}
        </div>
      </div>
    </section>
  );
}
