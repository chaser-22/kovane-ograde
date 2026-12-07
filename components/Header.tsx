"use client";

import { useEffect, useRef, useState } from "react";
import { getLenis } from "../lib/motion";
import { Arrow, Brand, instagram, sections } from "./Brand";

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
      // Hide while reading downwards, return on the way back up.
      if (Math.abs(y - last) > 8) {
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
        <a className="header-cta" href="#kontakt" data-magnetic>
          Zatražite ponudu <Arrow />
        </a>
        <button type="button" className="menu-button" aria-haspopup="dialog" aria-expanded={open} onClick={show}>
          Meni <i aria-hidden="true" />
        </button>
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
            <span>Kovane Ograde</span>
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
          <a className="text-link" href={instagram}>
            Instagram <Arrow />
          </a>
        </div>
      </dialog>
    </>
  );
}
