// What can be designed in the Studio, and which parts make sense together.
// The Studio offers only what `rules` allows and `resolve` drops everything
// else, so a design can never carry a part that does not belong on it.
// Sizes here are limits of the visualization, not of what can be made.

export const styles = [
  {
    id: "modern",
    name: "Moderna",
    title: "Čista linija",
    description: "Uspravni profili, precizan ritam i otvoren pogled.",
  },
  {
    id: "classic",
    name: "Klasična",
    title: "Kovani ornament",
    description: "Lučna silueta i detalji inspirisani tradicionalnim kovanjem.",
  },
  {
    id: "privacy",
    name: "Privatnost",
    title: "Mir iza kapije",
    description: "Pune horizontalne lamele za intimniji ulaz.",
  },
] as const;

export const finishes = [
  { id: "black", name: "Crna", color: "#222420", shine: "#666860" },
  { id: "anthracite", name: "Antracit", color: "#465158", shine: "#859199" },
  { id: "bronze", name: "Bronza", color: "#876342", shine: "#c5a17b" },
  { id: "ivory", name: "Slonovača", color: "#ddd1b9", shine: "#fff8e9" },
] as const;

export const products = [
  { id: "drive", name: "Kolska kapija", hint: "Za automobil: krilna ili klizna" },
  { id: "walk", name: "Pješačka kapija", hint: "Jedno krilo za prolaz" },
  { id: "fence", name: "Ograda", hint: "Polja među stubovima, bez otvaranja" },
  { id: "set", name: "Komplet ulaz", hint: "Obje kapije i ograda zajedno" },
] as const;

export const openings = { swing: "Krilna", slide: "Klizna" } as const;
export const sides = { left: "Lijevo", right: "Desno" } as const;
export const mounts = { ground: "Na tlu", wall: "Na zidiću" } as const;
export const tops = { arch: "Luk", flat: "Ravan", dip: "Udubljen" } as const;
export const tips = { spear: "Koplje", ball: "Kugla", none: "Bez vrha" } as const;
export const ornaments = { scroll: "Voluta", ring: "Krug", diamond: "Romb", none: "Bez ukrasa" } as const;
export const layouts = { all: "Svuda", middle: "U sredini", alternate: "Naizmjenično" } as const;
export const profiles = {
  standard: "Pravougaona",
  square: "Kvadratna",
  round: "Okrugla",
  hex: "Šestougaona",
  flat: "Pljosnata",
} as const;
export const weights = { slim: "Tanke", medium: "Srednje", heavy: "Masivne" } as const;
export const densities = { open: "Rijetke", standard: "Srednje", dense: "Guste" } as const;
export const directions = { vertical: "Uspravno", horizontal: "Vodoravno" } as const;
export const gaps = { none: "Bez razmaka", small: "Mali", wide: "Veliki" } as const;
export const fills = { open: "Otvoren", base: "Pun" } as const;
export const postCaps = { flat: "Ravna", pyramid: "Piramida", sphere: "Kugla" } as const;
export const barWidths = [10, 12, 14, 16, 17, 20, 22, 25, 26, 30, 32, 40] as const;

export const wallHeight = 45;
export const setWalkWidth = 100;
export const setBayWidth = 200;

export type GateStyle = (typeof styles)[number]["id"];
export type Finish = (typeof finishes)[number]["id"];
export type Product = (typeof products)[number]["id"];
export type Size = { width: number; height: number };
/** One bar changed on its own. */
export type Member = { profile?: keyof typeof profiles; thickness?: number; tip?: boolean; collar?: boolean };

/** Everything the visitor has chosen, including choices the current design cannot use. */
export type Design = {
  product: Product;
  style: GateStyle;
  finish: Finish;
  /** Each product keeps its own measurements. For a fence, width is one field. */
  size: Record<Product, Size>;
  opening: keyof typeof openings;
  /** Side a single sliding car gate travels to; in a set it leaves the walk gate. */
  slideTo: keyof typeof sides;
  /** Hinge side of the pedestrian gate. */
  hinge: keyof typeof sides;
  /** Where the pedestrian gate stands in a set. */
  walkSide: keyof typeof sides;
  /** Fence fields. */
  bays: number;
  /** Fence fields either side of a set. */
  wings: number;
  mount: keyof typeof mounts;
  top: keyof typeof tops;
  tip: keyof typeof tips;
  rings: boolean;
  crest: boolean;
  ornament: keyof typeof ornaments;
  layout: keyof typeof layouts;
  profile: keyof typeof profiles;
  weight: keyof typeof weights;
  density: keyof typeof densities;
  fill: keyof typeof fills;
  direction: keyof typeof directions;
  gap: keyof typeof gaps;
  cap: keyof typeof postCaps;
  /** Single-bar changes, keyed "section:bar". */
  members: Record<string, Member>;
};

export type Section = {
  kind: "swing" | "slide" | "walk" | "fence";
  /** Post centre to post centre, cm. */
  width: number;
  /** Height of the ironwork, cm. */
  height: number;
  /** Wall under the ironwork, cm. */
  lift: number;
  /** Walk gates: hinge side. Sliding gates: the side the leaf travels to. */
  side?: keyof typeof sides;
};

/** A checked design, ready to be built in 3D. */
export type GateBuild = Pick<
  Design,
  "style" | "finish" | "cap" | "top" | "tip" | "rings" | "crest" | "ornament" | "layout" | "profile"
> &
  Pick<Design, "weight" | "density" | "gap" | "members"> & {
    sections: Section[];
    base: boolean;
    horizontal: boolean;
  };

/** The details each style starts with. */
const recipes: Record<GateStyle, Partial<Design>> = {
  classic: { top: "arch", tip: "spear", rings: true, ornament: "scroll", crest: false, fill: "open" },
  modern: { top: "flat", tip: "none", rings: false, ornament: "none", crest: false, fill: "open" },
  privacy: { top: "flat", tip: "none", rings: false, ornament: "none", crest: false, fill: "open" },
};

export const defaultDesign: Design = {
  product: "drive",
  style: "classic",
  finish: "black",
  size: {
    drive: { width: 360, height: 165 },
    walk: { width: 100, height: 175 },
    fence: { width: 220, height: 130 },
    set: { width: 360, height: 170 },
  },
  opening: "swing",
  slideTo: "right",
  hinge: "left",
  walkSide: "left",
  bays: 3,
  wings: 1,
  mount: "ground",
  top: "arch",
  tip: "spear",
  rings: true,
  crest: false,
  ornament: "scroll",
  layout: "all",
  profile: "standard",
  weight: "medium",
  density: "standard",
  fill: "open",
  direction: "vertical",
  gap: "small",
  cap: "sphere",
  members: {},
};

export function applyStyle(design: Design, style: GateStyle): Design {
  return { ...design, ...recipes[style], style, members: {} };
}

export const looks: { name: string; swatch: Finish; style: GateStyle; changes: Partial<Design> }[] = [
  { name: "Kovana klasika", swatch: "black", style: "classic", changes: { cap: "sphere" } },
  { name: "Čista linija", swatch: "anthracite", style: "modern", changes: { cap: "flat", direction: "vertical" } },
  { name: "Puna privatnost", swatch: "bronze", style: "privacy", changes: { cap: "pyramid", gap: "small" } },
  {
    name: "Svijetla elegancija",
    swatch: "ivory",
    style: "classic",
    changes: { top: "dip", tip: "ball", ornament: "ring", layout: "middle", cap: "sphere" },
  },
];

export function applyLook(design: Design, look: (typeof looks)[number]): Design {
  return {
    ...applyStyle(design, look.style),
    profile: "standard",
    weight: "medium",
    density: "standard",
    layout: "all",
    ...look.changes,
    finish: look.swatch,
  };
}

const range = (min: number, max: number) => ({ min, max });

export function limits(design: Pick<Design, "product" | "opening">) {
  switch (design.product) {
    case "walk":
      return { width: range(80, 150), height: range(100, 220) };
    case "fence":
      return { width: range(150, 300), height: range(60, 200) };
    case "set":
      return { width: range(300, 500), height: range(120, 220) };
    default:
      return { width: design.opening === "slide" ? range(300, 600) : range(250, 500), height: range(120, 220) };
  }
}

export const counts = { bays: range(1, 6), wings: range(0, 2) };

const clamp = (value: number, { min, max }: { min: number; max: number }) =>
  Math.min(max, Math.max(min, Math.round(value)));

/** The current measurements, kept inside what the product allows. */
export function sizeOf(design: Design): Size {
  const allowed = limits(design),
    size = design.size[design.product];
  return { width: clamp(size.width, allowed.width), height: clamp(size.height, allowed.height) };
}

const keys = <K extends string>(record: Record<K, unknown>) => Object.keys(record) as K[];

const spacing = { open: 1.4, standard: 1, dense: 0.74 };

/** Distance between bars, metres. */
export const barPitch = (build: Pick<Design, "style" | "density">) =>
  (build.style === "classic" ? 0.127 : 0.089) * spacing[build.density];

/** Widths of the framed fields in one section, metres: one for each leaf. */
export function leafWidths(section: Section) {
  const clear = section.width / 100 - 0.13;
  if (section.kind === "fence") return [clear];
  if (section.kind === "slide") return [clear + 0.03];
  if (section.kind === "walk") return [clear];
  return [clear / 2 - 0.006, clear / 2 - 0.006];
}

/**
 * How many equal steps divide a field of this width. Always even, so that one
 * bar stands in the exact middle and an ornament can be centred on it.
 */
export const fieldSteps = (width: number, build: Pick<Design, "style" | "density">) =>
  Math.max(4, 2 * Math.round(width / barPitch(build) / 2));

const thickness = { slim: 0.7, medium: 1, heavy: 1.45 };
/** Width of an upright bar, metres. */
export const barWidth = (build: Pick<Design, "style" | "weight">) =>
  Math.round((build.style === "classic" ? 17 : 26) * thickness[build.weight]) / 1000;

/** Width of the upright on each side of a framed field, metres. */
export const stileWidth = 0.036;

/**
 * Where the upright bars of a field stand, metres from its middle. The open gap
 * is the same between any two bars as between an end bar and the frame.
 */
export function barPlaces(width: number, build: Pick<Design, "style" | "density" | "weight">) {
  const count = fieldSteps(width, build),
    step = (width - 2 * stileWidth + barWidth(build)) / count;
  return Array.from({ length: count - 1 }, (_, i) => (i + 1 - count / 2) * step);
}

/** Size of the scrolls that crown a gate of this height (metres). */
export const crestSize = (height: number) => Math.min(0.13, height * 0.075);

/** Whether a bar stands beneath the crowning ornament, where no tip fits. */
export function underCrest(build: GateBuild, id: string) {
  const [index, bar] = id.split(":").map(Number);
  const section = build.sections[index];
  if (!build.crest || !section || section.kind === "fence") return false;
  const widths = leafWidths(section);
  let n = bar - 1;
  for (const [leaf, width] of widths.entries()) {
    const places = barPlaces(width, build);
    if (n >= places.length) {
      n -= places.length;
      continue;
    }
    // Two leaves share the crown where they meet; a single leaf wears it in the middle.
    const at = widths.length === 1 ? 0 : (leaf ? -1 : 1) * (width / 2 - 0.02);
    return Math.abs(places[n] - at) < crestSize(section.height / 100) * 1.64 + 0.035;
  }
  return false;
}

const barCount = (section: Section, build: Pick<Design, "style" | "density">) =>
  leafWidths(section).reduce((sum, width) => sum + fieldSteps(width, build) - 1, 0);

/** Every upright bar of a design, as "section:bar", left to right. */
export function barIds(build: GateBuild) {
  if (build.style === "privacy" || build.horizontal) return [];
  return build.sections.flatMap((section, index) =>
    Array.from({ length: barCount(section, build) }, (_, i) => `${index}:${i + 1}`),
  );
}

export function sectionName(sections: Section[], index: number) {
  const { kind } = sections[index];
  if (kind === "walk") return "Pješačka kapija";
  if (kind !== "fence") return "Kolska kapija";
  if (sections.every((section) => section.kind === "fence")) return `Polje ${index + 1}`;
  return `Ograda, polje ${sections.slice(0, index + 1).filter((section) => section.kind === "fence").length}`;
}

/** Which controls belong to this product and style. */
export function rules(design: Design) {
  const classic = design.style === "classic",
    modern = design.style === "modern",
    privacy = design.style === "privacy";
  const horizontal = modern && design.direction === "horizontal";
  const gate = design.product !== "fence";
  return {
    /** Leaves that open, with hinges or a track and a handle. */
    gate,
    opening: design.product === "drive" || design.product === "set",
    slide: design.product === "drive" && design.opening === "slide",
    hinge: design.product === "walk",
    mount: design.product === "fence" || (design.product === "set" && design.wings > 0),
    /** Upright bars: they take a profile and can be changed one at a time. */
    upright: !privacy && !horizontal,
    tops: (classic ? keys(tops) : modern && !horizontal ? ["flat", "arch"] : ["flat"]) as (keyof typeof tops)[],
    tips: classic ? keys(tips) : [],
    rings: classic,
    /** The ornament above the middle of a gate. A fence has no middle to crown. */
    crest: classic && gate,
    ornaments: (classic ? keys(ornaments) : modern && !horizontal ? ["none", "diamond", "ring"] : []) as
      (keyof typeof ornaments)[],
    direction: modern,
    spacing: !privacy,
    fill: !privacy,
    gap: privacy,
  };
}

export function resolve(design: Design): GateBuild {
  const allowed = rules(design),
    { width, height } = sizeOf(design);
  const lift = allowed.mount && design.mount === "wall" ? wallHeight : 0;
  const fence = (span: number, tall: number): Section => ({ kind: "fence", width: span, height: tall, lift });
  let sections: Section[];
  if (design.product === "fence") {
    sections = Array.from({ length: clamp(design.bays, counts.bays) }, () => fence(width, height));
  } else if (design.product === "walk") {
    sections = [{ kind: "walk", width, height, lift: 0, side: design.hinge }];
  } else if (design.product === "set") {
    // The fence on a wall is shortened so that its top lines up with the gates.
    const wing = Array.from({ length: clamp(design.wings, counts.wings) }, () => fence(setBayWidth, height - lift));
    const walk: Section = { kind: "walk", width: setWalkWidth, height, lift: 0, side: design.walkSide };
    // A sliding leaf travels away from the pedestrian gate.
    const drive: Section = {
      kind: design.opening,
      width,
      height,
      lift: 0,
      side: design.walkSide === "left" ? "right" : "left",
    };
    sections = [...wing, ...(design.walkSide === "left" ? [walk, drive] : [drive, walk]), ...wing];
  } else sections = [{ kind: design.opening, width, height, lift: 0, side: design.slideTo }];

  const ornament = allowed.ornaments.includes(design.ornament) ? design.ornament : "none";
  // Only changes to bars that exist at these measurements survive.
  const members: Record<string, Member> = {};
  if (allowed.upright)
    for (const [id, member] of Object.entries(design.members)) {
      const [section, bar] = id.split(":").map(Number);
      if (!sections[section] || bar < 1 || bar > barCount(sections[section], design)) continue;
      members[id] = allowed.rings ? member : { profile: member.profile, thickness: member.thickness };
    }
  return {
    sections,
    style: design.style,
    finish: design.finish,
    cap: design.cap,
    top: allowed.tops.includes(design.top) ? design.top : allowed.tops[0],
    tip: allowed.tips.includes(design.tip) ? design.tip : "none",
    rings: allowed.rings && design.rings,
    crest: allowed.crest && design.crest,
    ornament,
    layout: design.layout,
    profile: allowed.upright ? design.profile : "standard",
    weight: design.weight,
    density: design.density,
    gap: design.gap,
    base: allowed.fill && design.fill === "base",
    horizontal: allowed.direction && design.direction === "horizontal",
    members,
  };
}

/** A fixed concept for the entrance scene. */
export function concept(
  style: GateStyle,
  finish: Finish,
  width: number,
  height: number,
  cap: Design["cap"],
): GateBuild {
  const design = applyStyle(defaultDesign, style);
  return {
    ...resolve({ ...design, finish, cap }),
    sections: [{ kind: "swing", width, height, lift: 0, side: "right" }],
  };
}

const lower = (text: string) => text.toLocaleLowerCase("sr-Latn");
const nameOf = <T extends { id: string; name: string }>(list: readonly T[], id: string) =>
  list.find((item) => item.id === id)!.name;

/** The whole run by its height: every field of a fence, every part of a set. */
function measurements(design: Design) {
  const { width, height } = sizeOf(design);
  let total = width;
  if (design.product === "fence") total = clamp(design.bays, counts.bays) * width;
  else if (design.product === "set")
    total += setWalkWidth + 2 * clamp(design.wings, counts.wings) * setBayWidth;
  return `${total} × ${height} cm`;
}

/** One line for the stage and the action bar. */
export function summary(design: Design) {
  return [
    nameOf(products, design.product),
    nameOf(styles, design.style),
    nameOf(finishes, design.finish),
    measurements(design),
  ].join(" · ");
}

/** The full specification that goes into the inquiry. */
export function describe(design: Design) {
  const build = resolve(design),
    allowed = rules(design),
    { width, height } = sizeOf(design);
  const parts: string[] = [];
  if (design.product === "drive") parts.push(`Kolska kapija (${lower(openings[design.opening])})`, measurements(design));
  else if (design.product === "walk")
    parts.push("Pješačka kapija", measurements(design), `šarke ${lower(sides[design.hinge])}`);
  else if (design.product === "fence")
    parts.push("Ograda", `polja: ${build.sections.length} × ${width} cm`, `visina ${height} cm`);
  else
    parts.push(
      "Komplet ulaz",
      `kolska kapija (${lower(openings[design.opening])}) ${width} cm`,
      `pješačka kapija ${setWalkWidth} cm, ${lower(sides[design.walkSide])}`,
      design.wings ? `ograda sa svake strane: ${design.wings} × ${setBayWidth} cm` : "bez ograde",
      `visina ${height} cm`,
    );
  const sliding = build.sections.find((section) => section.kind === "slide");
  if (sliding) parts.push(`klizi ${sliding.side === "left" ? "ulijevo" : "udesno"}, gledano sa ulice`);
  if (allowed.mount && design.mount === "wall") parts.push(`na zidiću ${wallHeight} cm`);
  parts.push(`stil: ${lower(nameOf(styles, design.style))}`, `boja: ${lower(nameOf(finishes, design.finish))}`);
  parts.push(`vrh: ${lower(tops[build.top])}`);
  if (build.tip !== "none") parts.push(`vrhovi šipki: ${lower(tips[build.tip])}`);
  if (build.ornament !== "none")
    parts.push(`ukras: ${lower(ornaments[build.ornament])}, ${lower(layouts[build.layout])}`);
  if (build.crest) parts.push("ukras na vrhu kapije");
  if (build.rings) parts.push("bronzani prstenovi");
  if (allowed.upright)
    parts.push(
      `šipke: ${lower(profiles[build.profile])}, ${lower(weights[build.weight])}, razmak: ${lower(densities[build.density])}`,
    );
  if (build.horizontal)
    parts.push(`vodoravne šipke: ${lower(weights[build.weight])}, razmak: ${lower(densities[build.density])}`);
  if (allowed.gap) parts.push(`razmak lamela: ${lower(gaps[build.gap])}`);
  if (build.base) parts.push("pun donji dio");
  parts.push(`kape stubova: ${lower(postCaps[build.cap])}`);
  const edited = Object.entries(build.members).flatMap(([id, member]) => {
    const [section, bar] = id.split(":").map(Number);
    const changes = [
      member.profile && lower(profiles[member.profile]),
      member.thickness && `${member.thickness} mm`,
      member.tip === undefined ? "" : member.tip ? "sa vrhom" : "bez vrha",
      member.collar === undefined ? "" : member.collar ? "sa prstenom" : "bez prstena",
    ].filter(Boolean);
    const where = build.sections.length > 1 ? `${lower(sectionName(build.sections, section))}, ` : "";
    return changes.length ? [`${where}šipka ${bar}: ${changes.join(", ")}`] : [];
  });
  if (edited.length) parts.push(`posebne šipke (${edited.join("; ")})`);
  return parts.join(" · ");
}

// A design travels in the link itself, so nothing has to be stored anywhere.

export function encodeDesign(design: Design) {
  // Only what differs from the defaults, so the link stays short.
  const changed = Object.entries(design).filter(
    ([key, value]) => JSON.stringify(value) !== JSON.stringify(defaultDesign[key as keyof Design]),
  );
  const data = JSON.stringify({ ...Object.fromEntries(changed), size: sizeOf(design) });
  return btoa(String.fromCharCode(...new TextEncoder().encode(data)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** Reads a link back, trusting none of it: unknown values fall back to the defaults. */
export function decodeDesign(code: string): Design | null {
  try {
    const text = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
    const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(text, (c) => c.charCodeAt(0))));
    if (!data || typeof data !== "object") return null;
    const one = <K extends string>(value: unknown, record: Record<K, unknown>, fallback: K) =>
      typeof value === "string" && Object.hasOwn(record, value) ? (value as K) : fallback;
    const byId = <K extends string>(list: readonly { id: K }[]) =>
      Object.fromEntries(list.map((item) => [item.id, true])) as Record<K, boolean>;
    const number = (value: unknown, allowed: { min: number; max: number }, fallback: number) =>
      typeof value === "number" && Number.isFinite(value) ? clamp(value, allowed) : fallback;
    const base = defaultDesign;
    const product = one(data.product, byId(products), base.product);
    const opening = one(data.opening, openings, base.opening);
    const allowed = limits({ product, opening });
    const members: Record<string, Member> = {};
    for (const [id, value] of Object.entries((data.members ?? {}) as Record<string, Member>).slice(0, 120)) {
      if (!/^\d{1,2}:\d{1,3}$/.test(id) || !value || typeof value !== "object") continue;
      members[id] = {
        profile: value.profile && Object.hasOwn(profiles, value.profile) ? value.profile : undefined,
        thickness: barWidths.find((width) => width === value.thickness),
        tip: typeof value.tip === "boolean" ? value.tip : undefined,
        collar: typeof value.collar === "boolean" ? value.collar : undefined,
      };
    }
    return {
      product,
      opening,
      style: one(data.style, byId(styles), base.style),
      finish: one(data.finish, byId(finishes), base.finish),
      size: {
        ...base.size,
        [product]: {
          width: number(data.size?.width, allowed.width, base.size[product].width),
          height: number(data.size?.height, allowed.height, base.size[product].height),
        },
      },
      slideTo: one(data.slideTo, sides, base.slideTo),
      hinge: one(data.hinge, sides, base.hinge),
      walkSide: one(data.walkSide, sides, base.walkSide),
      bays: number(data.bays, counts.bays, base.bays),
      wings: number(data.wings, counts.wings, base.wings),
      mount: one(data.mount, mounts, base.mount),
      top: one(data.top, tops, base.top),
      tip: one(data.tip, tips, base.tip),
      rings: typeof data.rings === "boolean" ? data.rings : base.rings,
      crest: typeof data.crest === "boolean" ? data.crest : base.crest,
      ornament: one(data.ornament, ornaments, base.ornament),
      layout: one(data.layout, layouts, base.layout),
      profile: one(data.profile, profiles, base.profile),
      weight: one(data.weight, weights, base.weight),
      density: one(data.density, densities, base.density),
      fill: one(data.fill, fills, base.fill),
      direction: one(data.direction, directions, base.direction),
      gap: one(data.gap, gaps, base.gap),
      cap: one(data.cap, postCaps, base.cap),
      members,
    };
  } catch {
    return null;
  }
}

/** A random but sensible look. Product and measurements stay as they are. */
export function surprise(design: Design, random = Math.random): Design {
  const pick = <V>(list: readonly V[]) => list[Math.floor(random() * list.length)];
  const style = pick(styles).id;
  const next = applyStyle(
    {
      ...design,
      finish: pick(finishes).id,
      cap: pick(keys(postCaps)),
      direction: pick(keys(directions)),
    },
    style,
  );
  const allowed = rules(next);
  return {
    ...next,
    top: pick(allowed.tops),
    tip: allowed.tips.length ? pick(allowed.tips) : "none",
    ornament: allowed.ornaments.length ? pick(allowed.ornaments) : "none",
    layout: pick(keys(layouts)),
    rings: allowed.rings && random() > 0.4,
    crest: allowed.crest && random() > 0.6,
    profile: pick(["standard", "standard", "square", "round"] as const),
    weight: pick(keys(weights)),
    density: pick(keys(densities)),
    gap: pick(keys(gaps)),
    fill: random() > 0.75 ? "base" : "open",
  };
}
