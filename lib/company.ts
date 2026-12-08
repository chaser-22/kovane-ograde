// The business details shown on the site, as supplied by the firm. Edit them here.
export const company = {
  name: "Monte Kov",
  town: "Danilovgrad",
  street: "Nikšićki put bb",
  phone: "+38269596949",
  phoneLabel: "+382 69 596 949",
  email: "kovaneogradecg@gmail.com",
  instagram: "https://www.instagram.com/kovaneogrademne/",
  instagramHandle: "@kovaneogrademne",
} as const;

export const address = `${company.street}, ${company.town}`;
export const tel = `tel:${company.phone}`;
export const mailto = `mailto:${company.email}`;
// A link rather than an embedded map: nothing loads from a third party until it is opened.
export const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address}, Crna Gora`)}`;
