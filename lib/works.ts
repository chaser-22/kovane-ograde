// Photographs of the firm's own work, from its Instagram page, used with its permission.
// The order here is the order in the gallery. Images are in public/work/<id>.webp.

export const categories = [
  {
    id: "kapije",
    name: "Kapije",
    cover: "22",
    text: "Ulaz koji se prvi vidi: krilne, klizne i pješačke, izrađene po mjeri.",
  },
  { id: "ograde", name: "Ograde", cover: "18", text: "Ritam profila koji uokviruje dvorište, terasu i balkon." },
  {
    id: "stepenista",
    name: "Stepeništa",
    cover: "45",
    text: "Gelenderi i stepeništa koja se vide iz svakog ugla kuće.",
  },
  {
    id: "namjestaj",
    name: "Namještaj i detalji",
    cover: "78",
    text: "Kovane linije i izvan ulaza: namještaj i detalji prema vašoj zamisli.",
  },
] as const;

export type Category = (typeof categories)[number]["id"];
export type Work = { id: string; category: Category; width: number; height: number; alt: string };

export const works: Work[] = [
  { id: "06", category: "kapije", width: 1600, height: 1183, alt: "Dvokrilna kovana kapija sa volutama na ulazu u dvorište" },
  { id: "01", category: "ograde", width: 1600, height: 1183, alt: "Kovana ograda terase s pogledom na more" },
  { id: "22", category: "kapije", width: 1265, height: 1600, alt: "Dvokrilna kapija sa kovanim lukom između kamenih stubova" },
  { id: "11", category: "stepenista", width: 1265, height: 1600, alt: "Kovani gelender sa drvenim rukohvatom uz kameno stepenište" },
  { id: "18", category: "ograde", width: 1600, height: 1183, alt: "Zaobljena balkonska ograda sa kovanim ornamentima" },
  { id: "12", category: "kapije", width: 1265, height: 1600, alt: "Pješačka kapija sa zlatnim detaljima" },
  { id: "78", category: "namjestaj", width: 1080, height: 810, alt: "Ram kreveta od kovanog gvožđa" },
  { id: "03", category: "kapije", width: 1265, height: 1600, alt: "Lučna pješačka kapija i kovana ograda uz ulicu" },
  { id: "10", category: "stepenista", width: 1600, height: 1183, alt: "Gelender stepeništa sa volutama" },
  { id: "04", category: "ograde", width: 1600, height: 1183, alt: "Ispupčena balkonska ograda na kamenoj fasadi" },
  { id: "26", category: "kapije", width: 1600, height: 1183, alt: "Kapija sa punim lamelama u sivoj boji" },
  { id: "83", category: "namjestaj", width: 1080, height: 1350, alt: "Kovani stalak za vino u obliku loze" },
  { id: "14", category: "kapije", width: 1265, height: 1600, alt: "Lučna pješačka kapija sa ukrasnim medaljonom" },
  { id: "70", category: "ograde", width: 1080, height: 1080, alt: "Kovane ograde balkona i terase na porodičnoj kući" },
  { id: "17", category: "stepenista", width: 1265, height: 1600, alt: "Kovani gelender unutrašnjeg stepeništa" },
  { id: "23", category: "kapije", width: 1265, height: 1600, alt: "Pješačka kapija u kamenom zidu sa volutama" },
  { id: "28", category: "ograde", width: 1265, height: 1600, alt: "Ograda terase sa gustim kovanim ornamentom" },
  { id: "21", category: "namjestaj", width: 1600, height: 1183, alt: "Detalj kovanog ukrasa sa monogramom" },
  { id: "59", category: "kapije", width: 1080, height: 810, alt: "Klizna kapija sa punom ispunom i zlatnim ukrasima" },
  { id: "09", category: "stepenista", width: 1265, height: 1600, alt: "Gelender sa kovanim lisnatim motivima" },
  { id: "19", category: "ograde", width: 1600, height: 1183, alt: "Kovana balkonska ograda, pogled s ulice" },
  { id: "02", category: "kapije", width: 1265, height: 1600, alt: "Pješačka kapija sa lučnim vrhom i kopljima" },
  { id: "52", category: "stepenista", width: 1080, height: 1350, alt: "Spoljno metalno stepenište sa ogradom" },
  { id: "92", category: "namjestaj", width: 1080, height: 1076, alt: "Krevet sa kovanim uzglavljem" },
  { id: "39", category: "kapije", width: 1360, height: 1360, alt: "Siva pješačka kapija sa talasastim ornamentom" },
  { id: "07", category: "ograde", width: 1265, height: 1600, alt: "Polje kovane ograde na zidiću" },
  { id: "27", category: "kapije", width: 1265, height: 1600, alt: "Antracit kapija sa horizontalnim lamelama" },
  { id: "16", category: "stepenista", width: 1600, height: 1183, alt: "Kovana ograda stepeništa i galerije" },
  { id: "49", category: "ograde", width: 1440, height: 1080, alt: "Kovana ograda sa pogledom na zaliv" },
  { id: "25", category: "kapije", width: 1265, height: 1600, alt: "Lučna kapija među kamenim stubovima sa fenjerima" },
  { id: "81", category: "namjestaj", width: 1080, height: 1080, alt: "Kovana zaštitna obloga sa volutama" },
  { id: "43", category: "ograde", width: 1360, height: 1360, alt: "Ograda ulaznog podesta i stepenica" },
  { id: "91", category: "kapije", width: 1080, height: 1354, alt: "Kapija sa drvenom ispunom i kovanim okvirom" },
  { id: "57", category: "ograde", width: 1080, height: 1080, alt: "Balkonska ograda sa geometrijskim motivom" },
  { id: "45", category: "stepenista", width: 1280, height: 1600, alt: "Gelender sa drvenim rukohvatom uz granitne stepenice" },
  { id: "33", category: "ograde", width: 1360, height: 1360, alt: "Kovana ograda sa volutama ispred čempresa" },
  { id: "87", category: "namjestaj", width: 766, height: 610, alt: "Kovana rešetka na prozoru" },
  { id: "53", category: "ograde", width: 1080, height: 810, alt: "Niz polja kovane ograde na terasi" },
];

export const workSrc = (id: string) => `/work/${id}.webp`;
