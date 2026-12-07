export const styles = [
  { id: "modern", name: "Moderna", title: "Čista linija", description: "Uspravni profili, precizan ritam i otvoren pogled." },
  { id: "classic", name: "Klasična", title: "Kovani ornament", description: "Lučna silueta i detalji inspirisani tradicionalnim kovanjem." },
  { id: "privacy", name: "Privatnost", title: "Mir iza kapije", description: "Pune horizontalne lamele za intimniji ulaz." },
] as const;

export const finishes = [
  { id: "black", name: "Crna", color: "#222420", shine: "#666860" },
  { id: "anthracite", name: "Antracit", color: "#465158", shine: "#859199" },
  { id: "bronze", name: "Bronza", color: "#876342", shine: "#c5a17b" },
  { id: "ivory", name: "Slonovača", color: "#ddd1b9", shine: "#fff8e9" },
] as const;

export const products = [
  { id: "gate", name: "Kapija" },
  { id: "fence", name: "Ograda" },
] as const;

export const mechanisms = [
  { id: "swing", name: "Krilno" },
  { id: "slide", name: "Klizno" },
] as const;

export type GateStyle = (typeof styles)[number]["id"];
export type Finish = (typeof finishes)[number]["id"];
export const postCaps = { flat: "Ravna", pyramid: "Piramida", sphere: "Kugla" } as const;
export const barProfiles = { square: "Kvadratna", round: "Okrugla", hex: "Šestougaona", flat: "Pljosnata" } as const;
export type BarProfile = keyof typeof barProfiles;
export const barWidths = [10, 12, 14, 16, 17, 20, 22, 25, 26, 30, 32, 40] as const;
export type Member = { profile?: BarProfile; thickness?: number; tip?: boolean; collar?: boolean };
export type Motif = "scroll" | "diamond" | "none";
export type Panel = { ornaments?: Record<number, Motif>; members?: Record<string, Member>; style: GateStyle; ornament?: boolean; motif?: "scroll" | "diamond" };

export type GateDesign = Panel & {
  finish: Finish;
  width: number;
  height: number;
  product?: (typeof products)[number]["id"];
  mechanism?: (typeof mechanisms)[number]["id"];
  cap?: keyof typeof postCaps;
  panels?: Panel[];
};

export const defaultDesign: GateDesign = {
  style: "classic", finish: "black", width: 360, height: 165,
  product: "gate", mechanism: "swing", ornament: true, cap: "sphere",
};

/** Editable bars or slats in one fence bay at the current size. */
export const memberCount = (design: GateDesign, panel: Panel) =>
  panel.style === "privacy"
    ? Math.max(5, Math.round(design.height / 10.2))
    : Math.max(2, Math.round((design.width - 13) / (panel.style === "classic" ? 12.7 : 8.9)) - 1);

/** Ornament positions in one fence bay at the current width. */
export const ornamentCount = (design: GateDesign) => Math.max(1, Math.round((design.width - 13) / 46));

export function panelDescription(panel: Panel, design: GateDesign) {
  const name = styles.find((item) => item.id === panel.style)?.name;
  // Edits to a bar that no longer exists after resizing stay out of the inquiry.
  const present = Object.entries(panel.members ?? {}).filter(([key]) => {
    const [style, number] = key.split("-");
    return style === panel.style && Number(number) <= memberCount(design, panel);
  });
  const details = present.map(([key, member]) => {
    const edits = [member.profile && barProfiles[member.profile], member.thickness && `${member.thickness} mm`, member.tip === undefined ? "" : member.tip ? "sa šiljkom" : "bez šiljka", member.collar === undefined ? "" : member.collar ? "sa prstenom" : "bez prstena"].filter(Boolean);
    return `${panel.style === "privacy" ? "Lamela" : "Šipka"} ${key.split("-")[1]} (${edits.join(", ")})`;
  });
  return [name, panel.ornament && (panel.motif === "diamond" ? "romb" : "voluta"), ...details, ...Object.entries(panel.ornaments ?? {}).filter(([n]) => Number(n) <= ornamentCount(design)).map(([n,m])=>`Ukras ${n}: ${m === "none" ? "bez ukrasa" : m === "scroll" ? "voluta" : "romb"}`)].filter(Boolean).join(", ");

}

export function fencePanels(design: GateDesign): Panel[] {
  return design.panels?.length ? design.panels : [{ style: design.style, ornament: design.ornament, motif: design.motif, members:design.members }];
}

export function describeGate(design: GateDesign) {
  const fence = design.product === "fence";
  const panels = fencePanels(design);
  return [
    fence ? "Ograda" : "Kapija",
    fence ? panels.map((p, i) => `Polje ${i + 1}: ${panelDescription(p, design)}`).join(" / ") : panelDescription(design, design),
    finishes.find((item) => item.id === design.finish)?.name,
    `${design.width * (fence ? panels.length : 1)} × ${design.height} cm`,
    !fence ? mechanisms.find((item) => item.id === (design.mechanism ?? "swing"))?.name : undefined,
    `Kapa stuba: ${postCaps[design.cap ?? "pyramid"]}`,
  ].filter(Boolean).join(" · ");
}
