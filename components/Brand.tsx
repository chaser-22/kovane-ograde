import Image from "next/image";
import { address, company, mailto, mapUrl, tel } from "../lib/company";

export const sections = [
  ["usluge", "Usluge"],
  ["radovi", "Radovi"],
  ["izrada", "Izrada"],
  ["studio", "Studio"],
  ["kontakt", "Kontakt"],
] as const;

/** The firm's badge. Decorative: its name is always written next to it. */
export function Logo({ size, eager }: { size: number; eager?: boolean }) {
  return (
    <Image
      className="logo"
      src="/brand/monte-kov.webp"
      alt=""
      width={size}
      height={size}
      loading={eager ? "eager" : "lazy"}
    />
  );
}

export function Brand() {
  return (
    <a className="brand" href="#vrh">
      <Logo size={64} eager />
      <span>
        {company.name}
        <small>{company.town}</small>
      </span>
    </a>
  );
}

export function ContactList() {
  return (
    <address className="contacts">
      <a href={tel}>
        <small>Telefon</small> {company.phoneLabel}
      </a>
      <a href={mailto}>
        <small>E-mail za ponude</small> {company.email}
      </a>
      <a href={mapUrl} target="_blank" rel="noreferrer">
        <small>Adresa</small> {address}
      </a>
      <a href={company.instagram} target="_blank" rel="noreferrer">
        <small>Instagram</small> {company.instagramHandle}
      </a>
    </address>
  );
}

export function Arrow() {
  return <span aria-hidden="true" className="arrow" />;
}
