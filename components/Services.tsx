import { spiral } from "../lib/spiral";
import { Arrow } from "./Brand";

// Weld point: the spark from the logo, drawn where two members meet.
function Spark({ x, y }: { x: number; y: number }) {
  return (
    <g className="spark" transform={`translate(${x} ${y})`}>
      <path d="M0-17V-5M0 5V13M-17 0H-5M5 0H17M-9-9-4-4M4 4 9 9M9-9 4-4M-4 4-9 9" />
      <circle r="2.4" />
    </g>
  );
}

function Fence() {
  const bars = Array.from({ length: 9 }, (_, i) => 66 + i * 23.5);
  return (
    <>
      <path data-stroke d="M8 232H312" />
      <path data-stroke d="M30 232V52H42V232M278 232V52H290V232M26 52H46M274 52H294" />
      <circle data-stroke cx="36" cy="44" r="8" />
      <circle data-stroke cx="284" cy="44" r="8" />
      <path data-stroke d="M42 84H278M42 96H278M42 200H278M42 212H278" />
      {bars.map((x) => (
        <path data-stroke key={x} d={`M${x} 212V68M${x - 4} 68 ${x} 54l4 14Z`} />
      ))}
      <path data-stroke d={spiral(160, 148, 25, -1, 1) + spiral(160, 148, 25, 1, 1)} />
      <path data-stroke d={spiral(160, 148, 17, -1, -1) + spiral(160, 148, 17, 1, -1)} />
      <Spark x={278} y={90} />
    </>
  );
}

// Height of the gate's arched rail: low at the posts, highest where the leaves meet.
function arch(x: number) {
  const t = 1 - Math.abs(x - 160) / 122;
  return 108 - 52 * t * t * (3 - 2 * t);
}

// The two leaves, each from its post to its meeting stile.
const leaves = [
  [38, 156],
  [164, 282],
];

function Gate() {
  const rail = (drop: number) =>
    leaves
      .map(([from, to]) =>
        Array.from({ length: 31 }, (_, i) => {
          const x = from + ((to - from) * i) / 30;
          return `${i ? "L" : "M"}${x.toFixed(1)} ${(arch(x) + drop).toFixed(1)}`;
        }).join(""),
      )
      .join("");
  // Four bars in each leaf, with the same gap everywhere.
  const bars = leaves.flatMap(([from, to]) => [1, 2, 3, 4].map((i) => from + ((to - from) * i) / 5));
  return (
    <>
      <path data-stroke d="M8 232H312" />
      <path data-stroke d="M24 232V70H38V232M282 232V70H296V232M20 70H42M278 70H300" />
      <path data-stroke d={rail(0)} />
      <path data-stroke d={rail(10)} />
      {bars.map((x) => (
        <path data-stroke key={x} d={`M${x} 224V${(arch(x) + 10).toFixed(1)}`} />
      ))}
      <path data-stroke d={`M156 224V${arch(156).toFixed(1)}M164 224V${arch(164).toFixed(1)}`} />
      <path data-stroke d={[150, 160, 214, 224].map((y) => `M38 ${y}H156M164 ${y}H282`).join("")} />
      <path data-stroke d={spiral(156, 187, 19, -1, 1) + spiral(164, 187, 19, 1, 1)} />
      <Spark x={164} y={155} />
    </>
  );
}

// A garden chair and side table.
function Furniture() {
  return (
    <>
      <path data-stroke d="M8 232H312" />
      <path data-stroke d="M52 152H152L166 136H68ZM52 152V158H152V152M152 158 166 142V136" />
      <path data-stroke d="M72 136C66 96 70 62 82 46C100 20 138 20 154 46C166 62 164 100 160 136" />
      <path data-stroke d="M117 28V136" />
      <path data-stroke d={spiral(117, 78, 16, -1, 1) + spiral(117, 78, 16, 1, 1)} />
      <path data-stroke d={spiral(117, 104, 12, -1, -1) + spiral(117, 104, 12, 1, -1)} />
      <path data-stroke d="M58 158C54 186 68 202 50 232M146 158C150 186 136 202 154 232" />
      <path data-stroke d="M76 158C78 184 72 204 78 224M164 144C160 176 170 198 168 224M62 198H142" />
      <ellipse data-stroke cx="244" cy="130" rx="50" ry="9" />
      <path data-stroke d="M194 130v6c8 14 92 14 100 0v-6M244 147V194" />
      <path data-stroke d="M244 190C234 212 214 204 206 232M244 190C254 212 274 204 282 232M244 194V232" />
      <path data-stroke d={spiral(244, 172, 10, -1, 1) + spiral(244, 172, 10, 1, 1)} />
      <Spark x={152} y={158} />
    </>
  );
}

const services = [
  {
    name: "Ograde",
    text: "Ritam profila koji uokviruje dvorište i kuću, u mjerama vašeg prostora.",
    drawing: <Fence />,
    href: "#kontakt",
    action: "Zatražite ponudu",
  },
  {
    name: "Kapije",
    text: "Ulaz koji se prvi vidi: krilne, klizne i pješačke, izrađene po mjeri.",
    drawing: <Gate />,
    href: "#kontakt",
    action: "Zatražite ponudu",
  },
  {
    name: "Kovani namještaj",
    text: "Kovane linije i izvan ulaza: namještaj izrađen prema vašoj zamisli.",
    drawing: <Furniture />,
    href: "#kontakt",
    action: "Zatražite ponudu",
  },
];

export function Services() {
  return (
    <section id="usluge" className="services" data-theme="dark" aria-labelledby="services-title">
      <div className="shell">
        <p className="eyebrow">Šta radimo</p>
        <h2 id="services-title" data-split>
          Više od ograde. <em>Potpis vašeg doma.</em>
        </h2>
        <ul className="services-grid">
          {services.map((service) => (
            <li key={service.name}>
              <figure data-draw>
                <svg viewBox="0 0 320 244" aria-hidden="true">
                  {service.drawing}
                </svg>
                <figcaption>Konceptualna skica</figcaption>
              </figure>
              <h3>{service.name}</h3>
              <p>{service.text}</p>
              <a className="text-link" href={service.href}>
                {service.action} <Arrow />
              </a>
            </li>
          ))}
        </ul>
        <ul className="services-promises">
          <li data-rise>Izrada po mjeri</li>
          <li data-rise>Stručan dizajn</li>
          <li data-rise>Dugogodišnje iskustvo</li>
        </ul>
      </div>
    </section>
  );
}
