# Monte Kov — agent instructions

Website of Monte Kov, Danilovgrad (fences, gates, wrought-iron furniture). Concept: **Beyond the Gate**. Copy is Montenegrin Latin with correct č ć š ž đ; English later. Next.js App Router, TypeScript, plain CSS, GSAP, Lenis, Three.js. No backend.
Page: entrance → services → Gate Studio → inquiry. Short on purpose: don't restore the collection or craft sections (kept on `backup/full-page`). `docs/brief.md` is history, not instructions.

## Design
- Adriatic luxury meets iron studio: editorial, generous space, quiet motion. No template look, rounded-card piles, neon or gratuitous gradients.
- Colors (`app/styles/base.css`): iron #171916, charcoal #343831, bronze #B9A17D, ink-bronze #725534 (small text on light), limestone #DED5C5, ivory #F5F2EB, ember #F06A1D (accent lines only).
- Fonts, self-hosted: Cormorant Garamond headlines, Manrope body.
- Must hold at 390, 768 and 1440 px without sideways scroll, by keyboard and with reduced motion. Content never depends on animation.

## No invented facts
- Never invent projects, prices, testimonials, years of experience, certifications, contacts or capabilities.
- Label concept and AI imagery as such. Don't scrape Instagram or publish client material without permission.
- Store no customer data or secrets, and never claim something was sent when it wasn't.

## Where things live
- `app/`: `page.tsx` section order · `layout.tsx` title and search data · `fonts.ts`
- `app/styles/`: `base` tokens · `chrome` header, footer, cursor · `entrance` · `story` services · `studio` · `inquiry`
- `components/`: `Header`, `Entrance`, `Services`, `Studio`, `Inquiry` (also joins it to Studio), `Footer`
- `components/`: `Brand` logo, nav list, contacts · `Cursor` pointer label · `Motion` smooth scroll and `data-*` reveals
- `components/studio/`: `Stage` 3D and photo view · `panels` choice tabs · `controls` inputs · `icons`
- `lib/catalog.ts`: products, options, what fits what, design links. Change the offer here only.
- `lib/company.ts`: contact details
- `lib/showroom/`: `forge` gate geometry · `scene` Studio renderer · `entrance` hero · `masonry` walls · `kit` shared 3D · `flat` no-WebGL
- `lib/`: `use-scene` scene loop · `motion` scrolling · `property-photo` visitor photo · `spiral` SVG curl
- `public/`: images. Entrance stills must match the first 3D frame (README, "Assets").

## Working rules
- Search first; read only what the change needs, and only line ranges in big files.
- No subagents, web search, refactors or extras that weren't asked for.
- After code changes: `npm run typecheck` and `npm run lint`. Before a commit: `npm run build`.
- Use the browser only for visual changes, at the screen width affected. Its pane may draw no animation frames, so check that before calling motion broken.
- Reply in a few lines: what changed and what's unverified.
- Work on a feature branch. No merge or production deploy without review.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
