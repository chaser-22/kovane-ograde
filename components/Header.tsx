"use client";

import { useEffect, useRef, useState } from "react";
import { company, tel } from "../lib/company";
import { getLenis } from "../lib/motion";
import { Arrow, Brand, ContactList, sections } from "./Brand";

export function Header() {
  const header = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const node = header.current;
    if (!node) return;
    let last = window.scrollY;
    function update() {
      const y = window.scrollY;
      const under = [...document.querySelectorAll<HTMLElement>("[data-theme]")].find((section) => {
        const box = section.getBoundingClientRect();
        return box.top <= 36 && box.bottom > 36;
      });
      node!.dataset.on = under?.dataset.theme ?? "dark";
      node!.dataset.scrolled = String(y > 40);
      // The Studio uses the whole screen, so the header stays out of its way.
      const studio = document.querySelector(".studio-grid")?.getBoundingClientRect();
      const covered = !!studio && studio.top <= 80 && studio.bottom > window.innerHeight * 0.6;
      // Hide while reading downwards, return on the way back up.
      if (covered) {
        node!.dataset.hidden = "true";
        last = y;
      } else if (Math.abs(y - last) > 8) {
        node!.dataset.hidden = String(y > last && y > window.innerHeight * 0.8);
        last = y;
      }
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  function show() {
    menu.current?.showModal();
    getLenis()?.stop();
    setOpen(true);
  }
  function close() {
    menu.current?.close();
    // Restart now: the dialog's close event arrives later and would cancel the
    // scroll that a menu link starts straight after this.
    getLenis()?.start();
  }

  return (
    <>
      <header className="header" ref={header} data-on="dark">
        <Brand />
        <nav className="header-nav" aria-label="Glavna navigacija">
          {sections.map(([id, name]) => (
            <a key={id} href={`#${id}`}>
              {name}
            </a>
          ))}
        </nav>
        <div className="header-actions">
          <a className="header-phone" href={tel} aria-label={`Pozovite ${company.phoneLabel}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5.5 3.5h3.6l1.7 4.4-2.2 1.5a11.5 11.5 0 0 0 6 6l1.5-2.2 4.4 1.7v3.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 3.5 5.7a2 2 0 0 1 2-2.2Z" />
            </svg>
            <span>{company.phoneLabel}</span>
          </a>
          <a className="header-cta" href="#kontakt" data-magnetic>
            Zatražite ponudu <Arrow />
          </a>
          <button type="button" className="menu-button" aria-haspopup="dialog" aria-expanded={open} onClick={show}>
            Meni <i aria-hidden="true" />
          </button>
        </div>
      </header>
      <dialog
        className="menu"
        ref={menu}
        aria-label="Meni"
        onClose={() => {
          setOpen(false);
          getLenis()?.start();
        }}
      >
        <div className="menu-body">
          <div className="menu-top">
            <span>{company.name}</span>
            <button type="button" onClick={close}>
              Zatvori
            </button>
          </div>
          <nav aria-label="Mobilna navigacija">
            {sections.map(([id, name], i) => (
              <a key={id} href={`#${id}`} onClick={close} style={{ "--i": i } as React.CSSProperties}>
                <small>0{i + 1}</small>
                {name}
              </a>
            ))}
          </nav>
          <ContactList />
        </div>
      </dialog>
    </>
  );
}
