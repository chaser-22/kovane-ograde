import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kovane Ograde MNE | Više od ograde",
  description: "Istražite koncepte arhitektonskih kapija i oblikujte svoj ulaz u interaktivnom Studiju kapija.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="sr-Latn-ME"><body>{children}</body></html>;
}
