import type { Metadata, Viewport } from "next";
import "./styles/base.css";
import "./styles/loader.css";
import "./styles/chrome.css";
import "./styles/entrance.css";
import "./styles/services.css";
import "./styles/gallery.css";
import "./styles/yard.css";
import "./styles/order.css";
import "./styles/inquiry.css";
import { cormorant, cormorantExt, manrope, manropeExt } from "./fonts";
import { company } from "../lib/company";

const title = `${company.name} | Kovane ograde i kapije, ${company.town}`;
const description = `${company.name}, ${company.town}: ograde, kapije i kovani namještaj, izrada po mjeri i stručan dizajn. Pogledajte fotografije naših radova i zatražite ponudu.`;

export const metadata: Metadata = {
  title,
  description,
  openGraph: { type: "website", locale: "sr_ME", siteName: company.name, title, description },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#f3f1ec" };

// Structured data for search engines, limited to what the firm has supplied.
const business = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: company.name,
  description,
  telephone: company.phone,
  email: company.email,
  address: {
    "@type": "PostalAddress",
    streetAddress: company.street,
    addressLocality: company.town,
    addressCountry: "ME",
  },
  sameAs: [company.instagram],
};

const fonts = [cormorant, cormorantExt, manrope, manropeExt].map((font) => font.variable).join(" ");

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="sr-Latn-ME" className={fonts}>
      <body>
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(business).replace(/</g, "\\u003c") }}
        />
      </body>
    </html>
  );
}
