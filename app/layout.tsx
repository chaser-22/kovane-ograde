import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/cormorant-garamond";
import "@fontsource-variable/cormorant-garamond/wght-italic.css";
import "./styles/base.css";
import "./styles/chrome.css";
import "./styles/entrance.css";
import "./styles/story.css";
import "./styles/studio.css";
import "./styles/inquiry.css";

export const metadata: Metadata = {
  title: "Kovane Ograde MNE | Više od ograde",
  description: "Istražite koncepte arhitektonskih kapija i oblikujte svoj ulaz u interaktivnom Studiju kapija.",
};

export const viewport: Viewport = { themeColor: "#171916" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="sr-Latn-ME">
      <body>{children}</body>
    </html>
  );
}
