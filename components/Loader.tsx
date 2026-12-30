"use client";

import { company } from "../lib/company";
import { Logo } from "./Brand";

// Lifts the dark screen once the opening photograph and the fonts are in: not so
// soon that it only flashes, and never later than four seconds. It runs while
// the page is still being read, so it does not wait for React.
const script = `(function () {
  var loader = document.querySelector(".loader"), start = performance.now(), done = false;
  function lift() {
    if (done) return;
    done = true;
    setTimeout(function () { loader.setAttribute("data-done", ""); }, Math.max(0, 1100 - (performance.now() - start)));
  }
  function wait() {
    var photo = document.querySelector(".hero-photo");
    Promise.all([photo && photo.decode(), document.fonts.ready]).then(lift, lift);
  }
  setTimeout(lift, 4000);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wait);
  else wait();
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
