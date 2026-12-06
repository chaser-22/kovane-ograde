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

export type GateStyle = (typeof styles)[number]["id"];
export type Finish = (typeof finishes)[number]["id"];
export type GateDesign = { style: GateStyle; finish: Finish; width: number; height: number };

export const defaultDesign: GateDesign = { style: "modern", finish: "black", width: 360, height: 165 };

export function describeGate({ style, finish, width, height }: GateDesign) {
  return `${styles.find((item) => item.id === style)?.name} · ${finishes.find((item) => item.id === finish)?.name} · ${width} × ${height} cm`;
}
