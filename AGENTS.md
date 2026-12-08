# Kovane Ograde MNE — project brief and agent instructions

## Mission
Build a distinctive, premium architectural metalwork website for the business behind https://www.instagram.com/kovaneogrademne/. Creative concept: **Beyond the Gate** — an architectural portfolio, cinematic entrance and useful interactive showroom. The site should turn interest into qualified quote requests, not simply replicate Instagram.

The business name, product range, photos, contact details, service coverage and manufacturing capabilities require client confirmation. Never invent real projects, addresses, prices, testimonials, years of experience or certifications. Do not scrape Instagram or publish client material without permission. Clearly label conceptual visuals and sample designs; do not imply they are actual installations.

## Creative direction
Adriatic Luxury meets Iron Studio. Architectural editorial composition, limestone, forged iron, natural Mediterranean light, restrained bronze, elegant proportions. Avoid template-like construction websites, excessive rounded cards, neon, gratuitous gradients and generic SaaS dashboards.
- Colors: forged iron #171916, charcoal #343831, bronze #B9A17D, limestone #DED5C5, ivory #F5F2EB. Check contrast and use a darker bronze for small text on light backgrounds.
- Typography: Cormorant Garamond (editorial headlines), Manrope (interface/body), or close local alternatives. Include Montenegrin Latin diacritics. Prefer locally served fonts or robust fallbacks.
- Visual rhythm: generous negative space, asymmetric editorial grids, strong image crops, subtle linework and technical drawings. Quiet mechanical motion.
- Working brand: Kovane Ograde MNE. Draft headline: “Više od ograde. Potpis vašeg doma.” Secondary line: “Prvi utisak počinje na kapiji.” Primary CTA: “Dizajnirajte svoju kapiju”; secondary CTA: “Istražite radove”.
- Primary language: Montenegrin Latin; English later. Use accurate local-language UI and avoid unverified marketing claims.

## Phase 1 — deliver a working, reviewable prototype
Implement, do not merely describe. Start with a clean branch and leave main untouched by application changes. Prefer Next.js App Router, TypeScript, Tailwind CSS, GSAP/ScrollTrigger (or performant CSS where enough) and SVG. Use current compatible stable packages, lockfile, standard scripts, no paid services or API keys. No Three.js or backend unless justified; SVG is sufficient for the first studio. Keep dependencies small.

Build these sections as a cohesive, responsive homepage:
1. Minimal header with wordmark, Radovi, Izrada, Studio, Kontakt and a quote CTA. Mobile navigation must work.
2. Cinematic hero: two detailed SVG gate leaves open apart from the center as the visitor scrolls, revealing an architectural backdrop. Keep headline and CTA legible before animation. No blocking intro, forced scrolling or loading screen. Use an elegant local SVG scene if approved photography is absent; prefer authentic supplied photography when available. Gate opening can be simplified on mobile or reduced-motion.
3. Editorial collection / projects section: modern, classic wrought iron and privacy concepts. Use distinct local SVG illustrations or licensed placeholder imagery; explicitly mark concept imagery. No fictitious project locations.
4. Craftsmanship section: from sketch to steel, line drawing to finished material; editorial storytelling with actual facts only. Use illustration where photos are unavailable.
5. Working Gate Studio: select Classic / Modern / Privacy, finish (black, anthracite, bronze, ivory), width and height in cm; render a genuinely different detailed vector gate for each style, update proportions and finish live, provide clear labels and accessible controls. Concept only, not engineering or price calculation. Provide a quote CTA which carries the selected configuration into inquiry form.
6. Inquiry section: name, contact, location, message, selected design summary. Client-side validation. Demo must not claim to send data; allow copying a formatted inquiry and link to verified Instagram. Do not invent phone/email or silently collect personal data. A real submission channel and uploads come later.
7. Footer with verified Instagram link and navigation. Clearly identify prototype imagery.

## UX and implementation requirements
- Design for 390px mobile, 768px tablet, 1440px desktop; no horizontal overflow.
- Semantic landmarks, accessible button names and keyboard interactions; visible focus, sufficient contrast, reduced-motion alternative, no animation-dependent access to content.
- Fast first paint, local responsive assets, avoid heavy videos and unbounded animation loops. No hotlinked photos of unknown provenance. Use lazy loading for below-fold media.
- Reusable components: Header, CinematicHero, Collection, Craftsmanship, GateStudio, Inquiry, Footer. Keep styles/tokens and design catalog separate from UI where practical.
- Store no customer data and no secrets. No mock success claims.
- Add metadata and descriptive alt text. Document how to run and where to replace assets, copy and contact details.
- Use a recognizable but restrained wordmark until the real logo arrives.
- A design should be visually impressive even with motion disabled.

## Acceptance checks
- Install dependencies, run typecheck, lint (using supported lint command), production build; report actual results.
- Run locally and inspect screenshots at desktop/mobile if browser tooling is available. Verify navigation, gate opening, all styles/finishes/dimension changes, quote prefill and copy flow; check keyboard and reduced motion.
- Do not claim tests were run if they were not. Fix errors before submitting.
- Create a descriptive commit/PR on a feature branch, list decisions and known limitations, provide preview or screenshots if available. Do not merge or deploy production without review.

## Later milestones (not Phase 1)
Real photo/video portfolio with filters and project detail pages; multilingual content; editable manufacturable gate catalog; real quote delivery and consent/privacy handling; property-photo upload with AI conceptual visualization and explicit client approval; SEO and production deployment on Vercel. Supabase and image-generation APIs only when requirements justify them.

## References
- Client profile: https://www.instagram.com/kovaneogrademne/
- Architectural presentation inspiration: https://heritagearchitectural.co.uk/
- Bespoke craft inspiration: https://www.blacksmithdesigner.com/
- Gate visualization inspiration: https://helius.sk/en/realizations/gates-and-fences/
These are references, not assets to copy.

## Client inputs before production
Original high-resolution installation photos, logo, workshop footage, real designs and options, confirmed contact details, service area, business/legal details, and approval of copy and visual identity.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
