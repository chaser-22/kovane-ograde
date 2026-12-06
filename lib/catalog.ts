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
export type Panel = { style: GateStyle; ornament?: boolean; motif?: "scroll" | "diamond" };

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

export function panelDescription(panel: Panel) {
  const name = styles.find((item) => item.id === panel.style)?.name;
  if (!panel.ornament) return name;
  return `${name}, ${panel.motif === "diamond" ? "romb" : "voluta"}`;
}

export function fencePanels(design: GateDesign): Panel[] {
  return design.panels?.length ? design.panels : [{ style: design.style, ornament: design.ornament, motif: design.motif }];
}

export function describeGate(design: GateDesign) {
  const fence = design.product === "fence";
  const panels = fencePanels(design);
  return [
    fence ? "Ograda" : "Kapija",
    fence ? panels.map((p, i) => `Polje ${i + 1}: ${panelDescription(p)}`).join(" / ") : panelDescription(design),
    finishes.find((item) => item.id === design.finish)?.name,
    `${design.width * (fence ? panels.length : 1)} × ${design.height} cm`,
    !fence ? mechanisms.find((item) => item.id === (design.mechanism ?? "swing"))?.name : undefined,
    `Kapa stuba: ${postCaps[design.cap ?? "pyramid"]}`,
  ].filter(Boolean).join(" · ");
}
