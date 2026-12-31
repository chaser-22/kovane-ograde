"use client";

import { company } from "../lib/company";
import { Logo } from "./Brand";

// Lifts the dark screen once both 3D scenes are built and the fonts are in: not so soon that it only flashes, and never later than four
// seconds. It starts while the page is still being read, not after React.
const script = `(function () {
  var loader = document.querySelector(".loader"), start = performance.now(), done = false, timer;
  function lift() {
    if (done) return;
    done = true;
    clearInterval(timer);
    setTimeout(function () { loader.setAttribute("data-done", ""); }, Math.max(0, 1100 - (performance.now() - start)));
  }
  timer = setInterval(function () {
    var gate = document.querySelector(".entrance-view canvas, .entrance[data-static]");
    if (gate && document.querySelector(".yard[data-ready], .yard[data-static]")) document.fonts.ready.then(lift);
  }, 80);
  setTimeout(lift, 4000);
})();`;

export function Loader() {
  return (
    <>
      <div className="loader" aria-hidden="true" suppressHydrationWarning>
        <Logo size={96} eager />
        <span>{company.name}</span>
        <i />
      </div>
      <script
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: script }}
      />
    </>
  );
}
