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
export type GateDesign = {
  style: GateStyle;
  finish: Finish;
  width: number;
  height: number;
  product?: (typeof products)[number]["id"];
  mechanism?: (typeof mechanisms)[number]["id"];
  ornament?: boolean;
};

export const defaultDesign: GateDesign = {
  style: "modern", finish: "black", width: 360, height: 165,
  product: "gate", mechanism: "swing", ornament: false,
};

export function describeGate({ style, finish, width, height, product, mechanism, ornament }: GateDesign) {
  return [
    product === "fence" ? "Ograda" : "Kapija",
    styles.find((item) => item.id === style)?.name,
    finishes.find((item) => item.id === finish)?.name,
    `${width} × ${height} cm`,
    product === "gate" ? mechanisms.find((item) => item.id === mechanism)?.name : undefined,
    ornament ? "Sa ornamentom" : undefined,
  ].filter(Boolean).join(" · ");
}
